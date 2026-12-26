function FatFishDuty(props) {
  const { t, sessionId, useSessionStatus, useChat } = props
  const status = useSessionStatus(snapshot => (
    sessionId === undefined ? undefined : snapshot.get(sessionId)
  ))
  const activity = typeof useChat === 'function' ? useChat(selectActivity) : 'run:'
  const outcome = typeof useChat === 'function' ? useChat(selectTurnOutcome) : ''
  const pending = status?.pendingInteraction != null
  const running = status?.running === true
  const unread = status?.completionUnread === true
  const failed = status?.completionFailed === true
  const errorMood = !running && !pending && unread && failed
  const workMood = pending ? 'wait' : running ? 'work' : errorMood ? 'error' : 'idle'
  const { kind: workKind, tool } = parseActivity(activity)

  const [count, setCount] = useState(() => readFeed() ?? 0)
  const [feedDay, setFeedDay] = useState(todayKey)
  const [stats, setStats] = useState(() => readStats() ?? emptyStats())
  const [quietUntil, setQuietUntil] = useState(() => readQuiet())
  const [idleShow, setIdleShow] = useState(() => readTheater())
  const [spot, setSpot] = useState(null)
  const [sleeping, setSleeping] = useState(false)
  const [sleepYawn, setSleepYawn] = useState(false)
  const [routine, setRoutine] = useState(null)
  const [menu, setMenu] = useState(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [shiftStart, setShiftStart] = useState(null)
  const [activityTick, setActivityTick] = useState(0)
  const [pageHidden, setPageHidden] = useState(() => (
    typeof document !== 'undefined' && document.hidden === true
  ))
  const [reduceMotion, setReduceMotion] = useState(() => (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ))
  const [canWebm] = useState(() => {
    if (typeof document === 'undefined') return true
    try {
      const probe = document.createElement('video')
      return typeof probe.canPlayType === 'function'
        && probe.canPlayType('video/webm; codecs="vp9"') !== ''
    } catch {
      return true
    }
  })
  const [videoBroken, setVideoBroken] = useState(false)
  const shiftStartRef = useRef(0)
  const rapidRef = useRef({ at: 0, count: 0 })
  const lastPetRef = useRef(-1)
  const lastRoutineRef = useRef(-1)
  const spotSeqRef = useRef(0)
  const overtimeStageRef = useRef(0)
  const workedMsRef = useRef(0)
  const runStartRef = useRef(0)
  const statusRef = useRef(status)
  const outcomeRef = useRef(outcome)
  const activeRef = useRef(false)
  const completionTimerRef = useRef(0)
  const shiftOutcomeRef = useRef('')
  const menuRef = useRef(null)
  const menuReturnRef = useRef(null)
  const menuOpenRef = useRef(false)
  const markerRef = useRef(null)
  const [anchor, setAnchor] = useState(null)
  statusRef.current = status
  outcomeRef.current = outcome
  activeRef.current = running || pending

  useLayoutEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined
    let raf = 0
    const measure = () => {
      const marker = markerRef.current
      const seat = marker && typeof marker.closest === 'function'
        ? marker.closest('[data-composer-seat]')
        : null
      if (!seat) {
        setAnchor(null)
        return
      }
      const r = seat.getBoundingClientRect()
      const vh = window.innerHeight || document.documentElement.clientHeight || 0
      if (r.width < 120 || r.height < 24 || vh <= 0) {
        setAnchor(null)
        return
      }
      const inset = Math.round(Math.min(28, Math.max(8, r.width * 0.03)))
      const maxWidth = Math.round(Math.max(220, Math.min(r.width - inset * 2, 520)))
      const next = {
        left: Math.round(r.left + inset),
        bottom: Math.round(vh - r.top + 4),
        maxWidth,
      }
      setAnchor(prev => (
        prev
        && prev.left === next.left
        && prev.bottom === next.bottom
        && prev.maxWidth === next.maxWidth
          ? prev
          : next
      ))
    }
    const schedule = () => {
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        measure()
      })
    }
    measure()
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    const marker = markerRef.current
    const seat = marker && typeof marker.closest === 'function'
      ? marker.closest('[data-composer-seat]')
      : null
    let ro = null
    if (seat && typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(schedule)
      ro.observe(seat)
    }
    return () => {
      if (raf) window.cancelAnimationFrame(raf)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      if (ro) ro.disconnect()
    }
  }, [sessionId])

  function nextSpot(fields) {
    spotSeqRef.current += 1
    return { id: spotSeqRef.current, ...fields }
  }

  useEffect(() => {
    if (spot == null) return undefined
    const ms = Math.max(0, spot.until - Date.now())
    const timer = setTimeout(() => {
      setSpot(current => (current && current.id === spot.id ? null : current))
    }, ms)
    return () => clearTimeout(timer)
  }, [spot])

  useEffect(() => {
    if (quietUntil <= Date.now()) return undefined
    const timer = setTimeout(() => {
      setQuietUntil(0)
      saveQuiet(0)
      setSleeping(false)
      setActivityTick(value => value + 1)
      setSpot(nextSpot({
        act: 'cheer',
        video: 'hop',
        fx: 'hearts',
        quipKey: 'quip.unquiet',
        until: Date.now() + QUIP_MS,
      }))
    }, Math.max(0, quietUntil - Date.now()))
    return () => clearTimeout(timer)
  }, [quietUntil])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduceMotion(query.matches)
    onChange()
    if (typeof query.addEventListener === 'function') query.addEventListener('change', onChange)
    else if (typeof query.addListener === 'function') query.addListener(onChange)
    return () => {
      if (typeof query.removeEventListener === 'function') query.removeEventListener('change', onChange)
      else if (typeof query.removeListener === 'function') query.removeListener(onChange)
    }
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const onVisibility = () => {
      const hidden = document.hidden === true
      setPageHidden(hidden)
      if (!hidden) {
        setSleeping(false)
        setActivityTick(value => value + 1)
      }
    }
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const onStorage = (event) => {
      if (event.key === FEED_KEY || event.key === null) {
        const stored = readFeed()
        setCount(stored === null ? 0 : stored)
        setFeedDay(todayKey())
      }
      if (event.key === QUIET_KEY || event.key === null) setQuietUntil(readQuiet())
      if (event.key === THEATER_KEY || event.key === null) setIdleShow(readTheater())
      if (event.key === STATS_KEY || event.key === null) setStats(readStats() ?? emptyStats())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    let timer = 0
    let cancelled = false
    const schedule = () => {
      const now = new Date()
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
      timer = setTimeout(() => {
        if (cancelled) return
        setCount(readFeed() ?? 0)
        setFeedDay(todayKey())
        setStats(readStats() ?? emptyStats())
        schedule()
      }, Math.max(1000, next.getTime() - now.getTime()))
    }
    schedule()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    const active = running || pending
    if (active) {
      if (shiftStartRef.current === 0) {
        shiftStartRef.current = Date.now()
        shiftOutcomeRef.current = outcomeRef.current
        setShiftStart(shiftStartRef.current)
      }
      if (running && runStartRef.current === 0) {
        runStartRef.current = Date.now()
      }
      if (!running && runStartRef.current !== 0) {
        workedMsRef.current += Math.max(0, Date.now() - runStartRef.current)
        runStartRef.current = 0
      }
      setNowMs(Date.now())
      setSleeping(false)
      return undefined
    }
    if (shiftStartRef.current === 0) return undefined
    if (runStartRef.current !== 0) {
      workedMsRef.current += Math.max(0, Date.now() - runStartRef.current)
      runStartRef.current = 0
    }
    if (completionTimerRef.current !== 0) return undefined
    completionTimerRef.current = setTimeout(() => {
      completionTimerRef.current = 0
      if (activeRef.current || shiftStartRef.current === 0) return
      const duration = workedMsRef.current
      workedMsRef.current = 0
      shiftStartRef.current = 0
      setShiftStart(null)
      const latestStatus = statusRef.current
      const failedNow = (outcomeRef.current.startsWith('error:') && outcomeRef.current !== shiftOutcomeRef.current)
        || (latestStatus?.completionUnread === true && latestStatus?.completionFailed === true)
      const today = todayKey()
      const previous = readStats() ?? emptyStats(today)
      const nextStats = {
        date: today,
        done: previous.done + (failedNow ? 0 : 1),
        failed: previous.failed + (failedNow ? 1 : 0),
        longest: Math.max(previous.longest, duration),
      }
      saveStats(nextStats)
      setStats(nextStats)
      setActivityTick(value => value + 1)
      setSpot(nextSpot({
        act: failedNow ? 'error' : 'cheer',
        video: failedNow ? null : 'hop',
        fx: failedNow ? '' : 'hearts',
        quipKey: failedNow ? 'quip.fail' : 'quip.done',
        stateKey: failedNow ? 'state.error' : 'state.done',
        stateMood: failedNow ? 'error' : 'done',
        until: Date.now() + 5200,
      }))
    }, 240)
    return () => {
      if (completionTimerRef.current !== 0) {
        clearTimeout(completionTimerRef.current)
        completionTimerRef.current = 0
      }
    }
  }, [running, pending])

  useEffect(() => {
    if (shiftStart == null) return undefined
    setNowMs(Date.now())
    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [shiftStart])

  useEffect(() => {
    if (shiftStart == null) {
      overtimeStageRef.current = 0
      return
    }
    const elapsed = Math.max(0, workedMsRef.current + (
      runStartRef.current !== 0 ? nowMs - runStartRef.current : 0
    ))
    const stage = elapsed >= 3600000 ? 3 : elapsed >= 1800000 ? 2 : elapsed >= 600000 ? 1 : 0
    if (stage > overtimeStageRef.current) {
      overtimeStageRef.current = stage
      setSpot(nextSpot({
        act: stage === 2 ? 'cheer' : 'bubble',
        video: stage === 2 ? 'hop' : null,
        fx: stage === 2 ? 'hearts' : 'bubbles',
        quipKey: `quip.overtime.${stage}`,
        until: Date.now() + 5200,
      }))
    }
  }, [nowMs, shiftStart])

  useEffect(() => {
    if (workMood !== 'idle' || quietUntil > Date.now() || reduceMotion || pageHidden) {
      setSleeping(false)
      return undefined
    }
    if (sleeping) return undefined
    const timer = setTimeout(() => {
      setSleeping(true)
      setRoutine(null)
    }, IDLE_NAP_MS)
    return () => clearTimeout(timer)
  }, [workMood, quietUntil, reduceMotion, pageHidden, sleeping, activityTick])

  useEffect(() => {
    if (!sleeping || workMood !== 'idle') {
      setSleepYawn(false)
      return undefined
    }
    setSleepYawn(true)
    const timer = setTimeout(() => setSleepYawn(false), 2600)
    return () => clearTimeout(timer)
  }, [sleeping, workMood])

  useEffect(() => {
    const paused = workMood !== 'idle' || quietUntil > Date.now()
      || sleeping || pageHidden || reduceMotion || !idleShow
    if (paused) {
      setRoutine(null)
      return undefined
    }
    let cancelled = false
    let timer = 0
    const schedule = (delay) => {
      timer = setTimeout(() => {
        if (cancelled) return
        let index = Math.floor(Math.random() * IDLE_ROUTINES.length)
        if (index === lastRoutineRef.current) index = (index + 1) % IDLE_ROUTINES.length
        lastRoutineRef.current = index
        const next = IDLE_ROUTINES[index]
        setRoutine(next)
        schedule(next.ms)
      }, delay)
    }
    schedule(IDLE_START_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [workMood, quietUntil, sleeping, pageHidden, reduceMotion, idleShow])

  useEffect(() => {
    if (menu == null) {
      if (menuOpenRef.current) {
        menuOpenRef.current = false
        const target = menuReturnRef.current
        const active = typeof document !== 'undefined' ? document.activeElement : null
        if (target && typeof target.focus === 'function' && (!active || active === document.body)) {
          target.focus()
        }
      }
      return undefined
    }
    menuOpenRef.current = true
    const frame = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => {
          const menuRoot = menuRef.current
          const first = menuRoot && menuRoot.querySelector('[role="menuitem"]')
          if (first && typeof first.focus === 'function') first.focus()
        })
      : 0
    const onPointer = (event) => {
      const target = event.target
      if (target && typeof target.closest === 'function' && target.closest('.dsh-fd-menu')) return
      menuOpenRef.current = false
      setMenu(null)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMenu(null)
        return
      }
      const menuRoot = menuRef.current
      if (!menuRoot || typeof document === 'undefined') return
      const items = Array.prototype.slice.call(menuRoot.querySelectorAll('[role="menuitem"]'))
      if (items.length === 0) return
      const current = items.indexOf(document.activeElement)
      let nextIndex = -1
      if (event.key === 'ArrowDown') nextIndex = (current + 1 + items.length) % items.length
      else if (event.key === 'ArrowUp') nextIndex = (current - 1 + items.length) % items.length
      else if (event.key === 'Home') nextIndex = 0
      else if (event.key === 'End') nextIndex = items.length - 1
      else if (event.key === 'Tab') nextIndex = (current + (event.shiftKey ? -1 : 1) + items.length) % items.length
      if (nextIndex >= 0) {
        event.preventDefault()
        items[nextIndex].focus()
      }
    }
    const onViewport = () => {
      menuOpenRef.current = false
      setMenu(null)
    }
    window.addEventListener('pointerdown', onPointer, true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onViewport)
    window.addEventListener('scroll', onViewport, true)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('pointerdown', onPointer, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onViewport)
      window.removeEventListener('scroll', onViewport, true)
    }
  }, [menu])

  const pet = () => {
    const now = Date.now()
    const rapid = rapidRef.current
    const streak = now - rapid.at < RAPID_MS ? rapid.count + 1 : 1
    rapidRef.current = { at: now, count: streak }
    setSleeping(false)
    setActivityTick(value => value + 1)
    if (streak >= GOLDEN_STREAK) {
      rapidRef.current = { at: 0, count: 0 }
      setSpot(nextSpot({
        act: 'cheer',
        video: 'hop',
        fx: 'sparkles hearts',
        quipKey: 'quip.golden',
        stateKey: 'state.golden',
        stateMood: 'golden',
        golden: true,
        until: now + 6000,
      }))
      return
    }
    const index = pickIndex(PET_COUNT, lastPetRef)
    setSpot(nextSpot({
      act: 'cheer',
      video: 'hop',
      fx: 'hearts',
      quipKey: `quip.pet.${index}`,
      until: now + QUIP_MS,
    }))
  }

  const feed = () => {
    const today = todayKey()
    const now = Date.now()
    setSleeping(false)
    setActivityTick(value => value + 1)
    const stored = readFeed()
    let base = feedDay === today ? count : 0
    if (stored !== null) base = stored
    if (base >= MAX_FEED) {
      setSpot(nextSpot({
        act: 'bubble',
        video: null,
        fx: 'bubbles',
        quipKey: 'quip.fed.full',
        until: now + QUIP_MS,
      }))
      return
    }
    const next = base + 1
    const previousStage = stageOf(base)
    const nextStage = stageOf(next)
    setFeedDay(today)
    setCount(next)
    saveFeed(next)
    let quipKey = 'quip.fed'
    let quipVars = { n: next }
    if (nextStage > previousStage) {
      quipKey = nextStage === 2 ? 'quip.fed.stage2' : 'quip.fed.stage1'
      quipVars = undefined
    }
    setSpot(nextSpot({
      act: 'snack',
      video: 'eat',
      fx: 'food hearts',
      quipKey,
      quipVars,
      until: now + QUIP_MS,
    }))
  }

  const toggleQuiet = () => {
    const now = Date.now()
    const isQuiet = quietUntil > now
    setSleeping(false)
    setActivityTick(value => value + 1)
    if (isQuiet) {
      setQuietUntil(0)
      saveQuiet(0)
      setSpot(nextSpot({
        act: 'cheer',
        video: 'hop',
        fx: 'hearts',
        quipKey: 'quip.unquiet',
        until: now + QUIP_MS,
      }))
    } else {
      const until = now + QUIET_MS
      setQuietUntil(until)
      saveQuiet(until)
      setSpot(null)
    }
    setMenu(null)
  }

  const toggleTheater = () => {
    const next = !idleShow
    setIdleShow(next)
    saveTheater(next)
    setSleeping(false)
    setActivityTick(value => value + 1)
    setSpot(nextSpot({
      act: 'cheer',
      video: 'hop',
      fx: 'hearts',
      quipKey: next ? 'quip.theaterOn' : 'quip.theaterOff',
      until: Date.now() + 3200,
    }))
    setMenu(null)
  }

  const resetFeed = () => {
    setCount(0)
    setFeedDay(todayKey())
    saveFeed(0)
    setSleeping(false)
    setActivityTick(value => value + 1)
    setSpot(nextSpot({
      act: 'bubble',
      video: null,
      fx: 'bubbles',
      quipKey: 'quip.reset.feed',
      until: Date.now() + QUIP_MS,
    }))
    setMenu(null)
  }

  const resetStats = () => {
    const fresh = emptyStats()
    setStats(fresh)
    saveStats(fresh)
    setSleeping(false)
    setActivityTick(value => value + 1)
    setSpot(nextSpot({
      act: 'bubble',
      video: null,
      fx: 'bubbles',
      quipKey: 'quip.reset.stats',
      until: Date.now() + QUIP_MS,
    }))
    setMenu(null)
  }

  const openMenu = (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (typeof window === 'undefined') return
    const menuWidth = 284
    const menuHeight = 200
    const gap = 8
    const trigger = event.currentTarget
    const rect = trigger && typeof trigger.getBoundingClientRect === 'function'
      ? trigger.getBoundingClientRect()
      : null
    menuReturnRef.current = trigger && typeof trigger.focus === 'function' ? trigger : null
    if (!rect) {
      setMenu({
        x: Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth - 8)),
        y: Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight - 8)),
      })
      return
    }
    const maxX = Math.max(8, window.innerWidth - menuWidth - 8)
    const x = Math.max(8, Math.min(rect.left + rect.width / 2 - menuWidth / 2, maxX))
    let y = rect.top - menuHeight - gap
    if (y < 8) y = rect.bottom + gap
    const maxY = Math.max(8, window.innerHeight - menuHeight - 8)
    setMenu({ x, y: Math.max(8, Math.min(y, maxY)) })
  }

  const quiet = quietUntil > Date.now()
  const elapsedMs = Math.max(0, workedMsRef.current + (
    runStartRef.current !== 0 ? nowMs - runStartRef.current : 0
  ))
  const timerSuffix = running && shiftStart != null
    ? ` · ${t('timer.prefix')} ${formatDuration(elapsedMs)}`
    : ''
  const overtimeTier = shiftStart == null || quiet
    ? 0
    : elapsedMs >= 3600000 ? 3 : elapsedMs >= 1800000 ? 2 : elapsedMs >= 600000 ? 1 : 0
  const workView = WORK_VIEWS[workKind] || WORK_VIEWS.generic
  let stateText = ''
  let stateMood = 'idle'
  let act = 'swim'
  let video = null
  let fx = 'softbubbles'
  let quipKey = 'quip.idle'
  let quipVars
  let thoughtKey = ''
  let golden = false

  const applySpot = (value) => {
    if (!value) return
    act = value.act || 'swim'
    video = value.video || null
    fx = value.fx || ''
    quipKey = value.quipKey
    quipVars = value.quipVars
    thoughtKey = value.thoughtKey || ''
    golden = value.golden === true
  }

  if (quiet) {
    stateText = t('state.quiet')
    stateMood = 'quiet'
    quipKey = 'quip.quiet'
    act = 'quiet'
    video = null
    fx = ''
  } else if (errorMood) {
    stateText = t('state.error')
    stateMood = 'error'
    quipKey = 'quip.fail'
    act = 'error'
    video = null
    fx = ''
  } else if (running || pending) {
    if (pending) {
      stateText = t('state.wait') + timerSuffix
      stateMood = 'wait'
      act = 'wait'
      video = null
      fx = 'thought'
      quipKey = 'quip.wait'
      thoughtKey = 'thought.wait'
    } else {
      stateText = t(workView.labelKey) + timerSuffix
      stateMood = 'work'
      act = workView.act
      video = workView.video || null
      fx = workView.fx || ''
      quipKey = workView.quipKey
      thoughtKey = workView.thoughtKey || ''
    }
    if (spot) applySpot(spot)
  } else if (spot) {
    stateText = spot.stateKey
      ? t(spot.stateKey)
      : t('state.idle') + (idleShow && routine ? ` · ${t(routine.labelKey)}` : '')
    stateMood = spot.stateMood || 'idle'
    applySpot(spot)
  } else if (sleeping) {
    stateText = t('state.sleep')
    stateMood = 'sleep'
    quipKey = 'idle.sleep'
    act = 'sleep'
    video = sleepYawn ? 'yawn' : null
    fx = 'zzz'
  } else {
    if (idleShow && routine) {
      act = routine.act
      video = routine.video || null
      fx = routine.fx || ''
      quipKey = routine.quipKey
      thoughtKey = routine.thoughtKey || ''
      stateText = t('state.idle') + ` · ${t(routine.labelKey)}`
    } else {
      act = 'swim'
      video = null
      fx = ''
      quipKey = 'quip.idle'
      stateText = t('state.idle')
    }
    stateMood = 'idle'
  }

  const videoSrc = video === 'code' ? ACTION_CODE
    : video === 'hop' ? ACTION_HOP
      : video === 'eat' ? ACTION_EAT
        : video === 'yawn' ? ACTION_YAWN
          : null
  const videoOn = videoSrc !== null && canWebm && !videoBroken
    && !reduceMotion && !quiet && !pageHidden
  const fxTokens = reduceMotion || pageHidden || quiet ? '' : fx
  const showGolden = golden && !quiet && !pageHidden
  const quipText = quipVars ? t(quipKey, quipVars) : t(quipKey)
  const thoughtText = thoughtKey ? t(thoughtKey) : ''
  const stageKey = stageOf(count)
  const stageLabel = t(`stage.${stageKey}`)
  let rootTitle = t('title', { stage: stageLabel, n: count })
  if (running && tool) rootTitle += ` · ${t('title.tool', { tool: shortenTool(tool) })}`
  const statsLine = stats.done + stats.failed > 0
    ? t('menu.stats', { done: stats.done, failed: stats.failed, longest: formatDuration(stats.longest) })
    : t('menu.stats.empty')
  const scale = 1 + Math.min(count, 10) * 0.002
  const liveText = quiet
    ? t('state.quiet')
    : errorMood
      ? t('state.error')
      : pending
        ? t('state.wait')
        : running
          ? t(workView.labelKey)
          : spot && spot.stateKey && !sleeping
            ? t(spot.stateKey)
            : sleeping ? t('state.sleep') : t('state.idle')

  const artNode = videoOn
    ? h('video', {
        key: video,
        src: videoSrc,
        autoPlay: true,
        muted: true,
        playsInline: true,
        loop: video === 'code',
        preload: 'auto',
        disablePictureInPicture: true,
        draggable: false,
        'aria-hidden': 'true',
        onError: () => setVideoBroken(true),
      })
    : h('img', {
        key: 'still',
        src: ART_DATA_URI,
        alt: '',
        draggable: false,
        'aria-hidden': 'true',
      })
  const swimmerNode = h('span', { className: 'dsh-fd-swimmer' },
    h('span', { className: 'dsh-fd-art', style: { '--fd-scale': String(scale) } }, artNode))
  const textNode = h('span', { className: 'dsh-fd-text' },
    h('span', { className: 'dsh-fd-state', title: stateText }, stateText),
    h('span', { className: 'dsh-fd-quip', title: quipText }, quipText))
  const feedLabel = count > 0 ? t('aria.feedCount', { n: count }) : t('aria.feed')
  const feedNode = h('button', {
    type: 'button',
    className: 'dsh-fd-feed',
    'aria-label': feedLabel,
    title: feedLabel,
    onClick: feed,
  }, t('feed'), count > 0
    ? h('span', { className: 'dsh-fd-badge', 'aria-hidden': 'true' }, count)
    : null)
  const moreNode = h('button', {
    type: 'button',
    className: 'dsh-fd-more',
    'aria-label': t('aria.menu'),
    title: t('aria.menu'),
    'aria-haspopup': 'menu',
    'aria-expanded': menu != null ? 'true' : undefined,
    onClick: openMenu,
  }, h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': 'true' },
    h('circle', { cx: 3, cy: 8, r: 1.6, fill: 'currentColor' }),
    h('circle', { cx: 8, cy: 8, r: 1.6, fill: 'currentColor' }),
    h('circle', { cx: 13, cy: 8, r: 1.6, fill: 'currentColor' })))

  const fxNode = h('span', { className: 'dsh-fd-fx', 'aria-hidden': 'true' },
    BUBBLES.map((bubble, index) => h('span', {
      key: `bubble-${index}`,
      className: 'dsh-fd-bubble',
      style: {
        left: bubble.left,
        '--s': `${bubble.size}px`,
        '--dur': `${bubble.dur}s`,
        '--delay': `${bubble.delay}s`,
        '--drift': `${bubble.drift}px`,
      },
    })),
    HEARTS.map((heart, index) => h('span', {
      key: `heart-${index}`,
      className: 'dsh-fd-heart',
      style: {
        left: heart.left,
        '--s': `${heart.size}px`,
        '--delay': heart.delay,
        '--drift': `${heart.drift}px`,
      },
    }, '\u2665')),
    ZEES.map((zee, index) => h('span', {
      key: `zee-${index}`,
      className: 'dsh-fd-z',
      style: {
        left: zee.left,
        top: zee.top,
        '--s': `${zee.size}px`,
        '--delay': zee.delay,
        '--drift': `${zee.drift}px`,
      },
    }, 'z')),
    SPARKS.map((spark, index) => h('span', {
      key: `spark-${index}`,
      className: 'dsh-fd-spark',
      style: {
        left: spark.left,
        top: spark.top,
        '--s': `${spark.size}px`,
        '--delay': spark.delay,
      },
    }, '\u2726')),
    CODEBITS.map((code, index) => h('span', {
      key: `code-${index}`,
      className: 'dsh-fd-code',
      style: {
        left: code.left,
        top: code.top,
        '--delay': code.delay,
        '--drift': `${code.drift}px`,
      },
    }, code.text)),
    h('span', { className: 'dsh-fd-thought' }, thoughtText),
    h('span', { className: 'dsh-fd-food' }, '+1'))

  const menuNode = menu == null ? null : h('div', {
    ref: menuRef,
    className: 'dsh-fd-menu',
    role: 'menu',
    'aria-label': t('menu.title'),
    style: { left: `${menu.x}px`, top: `${menu.y}px` },
  },
  h('div', { className: 'dsh-fd-menu-title' }, t('menu.title')),
  h('div', { className: 'dsh-fd-menu-stats' }, statsLine),
  h('button', {
    type: 'button',
    role: 'menuitem',
    onClick: toggleQuiet,
  }, t(quiet ? 'menu.unquiet' : 'menu.quiet')),
  h('button', {
    type: 'button',
    role: 'menuitem',
    onClick: toggleTheater,
  }, t(idleShow ? 'menu.theaterOn' : 'menu.theaterOff')),
  h('button', {
    type: 'button',
    role: 'menuitem',
    onClick: resetFeed,
  }, t('menu.resetFeed')),
  h('button', {
    type: 'button',
    role: 'menuitem',
    onClick: resetStats,
  }, t('menu.resetStats')))

  const rootNode = h('div', {
    className: 'dsh-fd-root',
    'data-floating': anchor != null ? 'true' : undefined,
    style: anchor != null ? {
      position: 'fixed',
      left: anchor.left + 'px',
      bottom: anchor.bottom + 'px',
      maxWidth: anchor.maxWidth + 'px',
    } : undefined,
    role: 'group',
    'aria-label': t('aria.group'),
    title: rootTitle,
    'data-mood': stateMood,
    'data-act': act,
    'data-video': videoOn ? 'true' : 'false',
    'data-fx': fxTokens || undefined,
    'data-golden': showGolden ? 'true' : undefined,
    'data-quiet': quiet ? 'true' : undefined,
    'data-hidden': pageHidden ? 'true' : undefined,
    'data-overtime': overtimeTier > 0 ? String(overtimeTier) : undefined,
  },
  h('div', { className: 'dsh-fd-tank' },
    h('span', { className: 'dsh-fd-glow', 'aria-hidden': 'true' }),
    h('button', {
      type: 'button',
      className: 'dsh-fd-pet',
      'aria-label': t('aria.pet'),
      title: rootTitle,
      'aria-haspopup': 'menu',
      'aria-expanded': menu != null ? 'true' : undefined,
      onClick: pet,
      onContextMenu: openMenu,
    }, swimmerNode),
    fxNode),
  textNode,
  feedNode,
  moreNode,
  h('span', {
    className: 'dsh-fd-sr',
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'true',
  }, liveText))

  const markerNode = h('span', {
    ref: markerRef,
    'aria-hidden': 'true',
    style: { display: 'none' },
  })
  return h(Fragment, null,
    h('style', null, CSS),
    markerNode,
    anchor != null && typeof document !== 'undefined'
      ? createPortal(rootNode, document.body)
      : rootNode,
    menuNode && typeof document !== 'undefined'
      ? createPortal(menuNode, document.body)
      : menuNode)
}
