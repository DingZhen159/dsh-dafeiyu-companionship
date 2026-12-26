const FEED_KEY = 'dsh-dafeiyu-companionship.feed.v1'
const QUIET_KEY = 'dsh-dafeiyu-companionship.quiet.v1'
const THEATER_KEY = 'dsh-dafeiyu-companionship.theater.v1'
const STATS_KEY = 'dsh-dafeiyu-companionship.stats.v1'
const QUIP_MS = 4600
const QUIET_MS = 60 * 60 * 1000
const IDLE_NAP_MS = 90 * 1000
const IDLE_START_MS = 1400
const RAPID_MS = 1300
const GOLDEN_STREAK = 7
const PET_COUNT = 8
const MAX_FEED = 9999

// Embedded canonical artwork. The unmodified files live in assets/.
const ART_DATA_URI = '__ART_DATA_URI__'
const ACTION_CODE = '__ACTION_CODE__'
const ACTION_HOP = '__ACTION_HOP__'
const ACTION_EAT = '__ACTION_EAT__'
const ACTION_YAWN = '__ACTION_YAWN__'

function pad2(value) {
  return String(value).padStart(2, '0')
}

function todayKey() {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

function stageOf(count) {
  if (count >= 10) return 2
  if (count >= 4) return 1
  return 0
}

function formatDuration(ms) {
  const total = Math.floor(Math.max(0, ms) / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (hours > 0) return `${hours}:${pad2(minutes)}:${pad2(seconds)}`
  return `${pad2(minutes)}:${pad2(seconds)}`
}

function pickIndex(length, lastRef) {
  if (length <= 0) return 0
  let index = Math.floor(Math.random() * length)
  if (length > 1 && index === lastRef.current) index = (index + 1) % length
  lastRef.current = index
  return index
}

function shortenTool(name) {
  const value = String(name == null ? '' : name)
  return value.length > 28 ? `${value.slice(0, 25)}...` : value
}

// ---------- localStorage helpers (never throw) ----------
function readFeed() {
  try {
    const raw = localStorage.getItem(FEED_KEY)
    if (raw === null) return null
    const parsed = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object') return null
    if (parsed.date !== todayKey()) return 0
    const count = Number(parsed.count)
    return Number.isFinite(count) && count > 0 ? Math.min(Math.floor(count), MAX_FEED) : 0
  } catch {
    return null
  }
}

function saveFeed(count) {
  try {
    localStorage.setItem(FEED_KEY, JSON.stringify({ date: todayKey(), count }))
  } catch {}
}

function readQuiet() {
  try {
    const raw = localStorage.getItem(QUIET_KEY)
    if (raw === null) return 0
    const until = Number(raw)
    return Number.isFinite(until) && until > Date.now() ? until : 0
  } catch {
    return 0
  }
}

function saveQuiet(until) {
  try {
    if (until > Date.now()) localStorage.setItem(QUIET_KEY, String(until))
    else localStorage.removeItem(QUIET_KEY)
  } catch {}
}

function readTheater() {
  try {
    const raw = localStorage.getItem(THEATER_KEY)
    return raw === null ? true : raw !== '0'
  } catch {
    return true
  }
}

function saveTheater(on) {
  try {
    localStorage.setItem(THEATER_KEY, on ? '1' : '0')
  } catch {}
}

function emptyStats(day) {
  return { date: day || todayKey(), done: 0, failed: 0, longest: 0 }
}

function readStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (raw === null) return null
    const parsed = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object' || parsed.date !== todayKey()) return null
    return {
      date: parsed.date,
      done: Math.max(0, Math.floor(Number(parsed.done) || 0)),
      failed: Math.max(0, Math.floor(Number(parsed.failed) || 0)),
      longest: Math.max(0, Math.floor(Number(parsed.longest) || 0)),
    }
  } catch {
    return null
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats))
  } catch {}
}

// ---------- activity classification ----------
function toolKind(name) {
  const n = String(name == null ? '' : name).toLowerCase()
  if (!n) return 'tool'
  if (/(pwsh|powershell|bash|shell|terminal|command|cmd|exec|subprocess|runner)/.test(n)) return 'shell'
  if (/(todo|plan|goal|schedule|agent|team|workflow|skill)/.test(n)) return 'plan'
  if (/(web|fetch|browse|http|url|curl|crawl|navigate)/.test(n)) return 'web'
  if (/(read|grep|glob|search|find|list|view|inspect|stat|open|ls)/.test(n)) return 'read'
  if (/(edit|write|patch|apply|replace|create|save|modify|notebook)/.test(n)) return 'edit'
  return 'tool'
}

function selectActivity(chat) {
  const legacy = chat && chat.legacy
  if (!legacy) return 'run:'
  const calls = legacy.runningCalls
  if (Array.isArray(calls) && calls.length > 0) {
    const call = calls[calls.length - 1]
    const name = call && typeof call.name === 'string' ? call.name : ''
    return `tool:${toolKind(name)}:${name.slice(0, 80)}`
  }
  const partial = legacy.partial
  const blocks = partial && Array.isArray(partial.blocks) ? partial.blocks : null
  if (blocks) {
    let hasReasoning = false
    let hasText = false
    let hasToolCall = false
    for (const block of blocks) {
      if (!block) continue
      if (block.kind === 'reasoning' && typeof block.text === 'string' && block.text.trim()) hasReasoning = true
      else if (block.kind === 'text' && typeof block.text === 'string' && block.text.trim()) hasText = true
      else if (block.kind === 'tool-call') hasToolCall = true
    }
    if (hasText) return 'draft:'
    if (hasReasoning) return 'think:'
    if (hasToolCall) return 'run:'
  }
  return 'run:'
}

function parseActivity(activity) {
  if (typeof activity !== 'string') return { kind: 'generic', tool: '' }
  if (activity.startsWith('tool:')) {
    const split = activity.indexOf(':', 5)
    if (split > 0) {
      return { kind: activity.slice(5, split) || 'tool', tool: activity.slice(split + 1) }
    }
  }
  if (activity === 'think:') return { kind: 'think', tool: '' }
  if (activity === 'draft:') return { kind: 'draft', tool: '' }
  return { kind: 'generic', tool: '' }
}

function selectTurnOutcome(chat) {
  const legacy = chat && chat.legacy
  if (!legacy) return ''
  const nodes = legacy.nodes
  let lastTurn = -1
  let errorTurn = -1
  let errorSeq = -1
  if (Array.isArray(nodes)) {
    for (const node of nodes) {
      if (!node || typeof node.turn !== 'number') continue
      if (node.turn > lastTurn) lastTurn = node.turn
      if (node.kind === 'turn-error') {
        if (node.turn > errorTurn || (node.turn === errorTurn && node.seq > errorSeq)) {
          errorTurn = node.turn
          errorSeq = node.seq
        }
      }
    }
  }
  const ends = legacy.turnEnds
  if (ends && typeof ends.forEach === 'function') {
    ends.forEach((_value, key) => {
      if (typeof key === 'number' && key > lastTurn) lastTurn = key
    })
  }
  if (lastTurn < 0) return ''
  if (errorTurn === lastTurn) return `error:${errorTurn}:${errorSeq}`
  return `ok:${lastTurn}`
}

// ---------- idle routines, work mapping ----------
const IDLE_ROUTINES = [
  { id: 'bubble',   act: 'bubble',   video: null,   fx: 'bubbles',   labelKey: 'act.bubble',   quipKey: 'idle.bubble',   ms: 9000 },
  { id: 'swim',     act: 'swim',     video: null,   fx: 'softbubbles', labelKey: 'act.swim',   quipKey: 'idle.swim',     ms: 10000 },
  { id: 'daydream', act: 'daydream', video: null,   fx: 'thought',   labelKey: 'act.daydream', quipKey: 'idle.daydream', ms: 9000, thoughtKey: 'thought.daydream' },
  { id: 'snack',    act: 'snack',    video: 'eat',  fx: 'hearts',    labelKey: 'act.snack',    quipKey: 'idle.snack',    ms: 8500 },
  { id: 'practice', act: 'code',     video: 'code', fx: 'codebits',  labelKey: 'act.practice', quipKey: 'idle.practice', ms: 9000 },
  { id: 'cheer',    act: 'cheer',    video: 'hop',  fx: 'hearts',    labelKey: 'act.cheer',    quipKey: 'idle.cheer',    ms: 8500 },
  { id: 'stretch',  act: 'stretch',  video: 'yawn', fx: 'zzz',       labelKey: 'act.stretch',  quipKey: 'idle.stretch',  ms: 9000 },
]

const WORK_VIEWS = {
  shell:   { act: 'code',     video: 'code', fx: 'codebits',        labelKey: 'work.shell',   quipKey: 'quip.work.shell' },
  edit:    { act: 'code',     video: 'code', fx: 'codebits',        labelKey: 'work.edit',    quipKey: 'quip.work.edit' },
  draft:   { act: 'code',     video: 'code', fx: 'codebits',        labelKey: 'work.draft',   quipKey: 'quip.work.draft' },
  tool:    { act: 'code',     video: 'code', fx: 'codebits',        labelKey: 'work.tool',    quipKey: 'quip.work.tool' },
  read:    { act: 'research', video: null,   fx: 'bubbles thought', labelKey: 'work.read',    quipKey: 'quip.work.read',  thoughtKey: 'thought.read' },
  web:     { act: 'research', video: null,   fx: 'bubbles thought', labelKey: 'work.web',     quipKey: 'quip.work.web',   thoughtKey: 'thought.web' },
  plan:    { act: 'research', video: null,   fx: 'bubbles thought', labelKey: 'work.plan',    quipKey: 'quip.work.plan',  thoughtKey: 'thought.plan' },
  think:   { act: 'research', video: null,   fx: 'bubbles thought', labelKey: 'work.think',   quipKey: 'quip.work.think', thoughtKey: 'thought.think' },
  generic: { act: 'research', video: null,   fx: 'bubbles',         labelKey: 'work.generic', quipKey: 'quip.work.generic' },
}

const BUBBLES = [
  { left: '24%', size: 6, dur: 4.9, delay: -0.2, drift: 6 },
  { left: '34%', size: 9, dur: 5.6, delay: -1.6, drift: -8 },
  { left: '45%', size: 5, dur: 4.4, delay: -3.1, drift: 9 },
  { left: '55%', size: 10, dur: 6.0, delay: -0.9, drift: -6 },
  { left: '64%', size: 7, dur: 5.1, delay: -2.5, drift: 10 },
  { left: '73%', size: 8, dur: 5.8, delay: -4.0, drift: -9 },
  { left: '82%', size: 6, dur: 4.7, delay: -1.2, drift: 5 },
  { left: '40%', size: 4, dur: 3.9, delay: -2.2, drift: -4 },
  { left: '58%', size: 5, dur: 4.2, delay: -3.6, drift: 7 },
]

const HEARTS = [
  { left: '34%', size: 11, delay: '0s', drift: -6 },
  { left: '48%', size: 13, delay: '0.22s', drift: 6 },
  { left: '62%', size: 10, delay: '0.44s', drift: 9 },
]

const ZEES = [
  { left: '64%', top: '8px', size: 9, delay: '0s', drift: 6 },
  { left: '71%', top: '2px', size: 11, delay: '0.55s', drift: 8 },
  { left: '78%', top: '-4px', size: 13, delay: '1.1s', drift: 10 },
]

const SPARKS = [
  { left: '18%', top: '8%', size: 10, delay: '0s' },
  { left: '78%', top: '2%', size: 12, delay: '0.18s' },
  { left: '86%', top: '38%', size: 9, delay: '0.35s' },
  { left: '12%', top: '44%', size: 11, delay: '0.52s' },
]

const CODEBITS = [
  { left: '70%', top: '-2%', text: '<', delay: '0s', drift: 4 },
  { left: '82%', top: '8%', text: '/', delay: '0.45s', drift: -5 },
  { left: '64%', top: '16%', text: '>', delay: '0.9s', drift: 7 },
]
