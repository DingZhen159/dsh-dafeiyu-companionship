import base64
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')


def read_text(rel):
    with open(os.path.join(SRC, rel), encoding='utf-8') as f:
        return f.read()


def data_uri(rel, mime):
    with open(os.path.join(ROOT, rel), 'rb') as f:
        return 'data:' + mime + ';base64,' + base64.b64encode(f.read()).decode('ascii')


zh = json.loads(read_text('dict.zh.json'))
en = json.loads(read_text('dict.en.json'))
if set(zh) != set(en):
    missing_zh = sorted(set(en) - set(zh))
    missing_en = sorted(set(zh) - set(en))
    raise SystemExit('locale key mismatch: zh=' + repr(missing_zh) + ' en=' + repr(missing_en))

css = read_text('style.css')
helpers = read_text('helpers.js')
component = read_text('component.js')
footer = read_text('footer.js')

assets = {
    '__ART_DATA_URI__': data_uri('assets/dafeiyu-front.png', 'image/png'),
    '__ACTION_CODE__': data_uri('assets/animations/coding.webm', 'video/webm'),
    '__ACTION_HOP__': data_uri('assets/animations/happy_hop.webm', 'video/webm'),
    '__ACTION_EAT__': data_uri('assets/animations/eating_rice.webm', 'video/webm'),
    '__ACTION_YAWN__': data_uri('assets/animations/sleepy_yawn.webm', 'video/webm'),
}
for token, value in assets.items():
    if token not in helpers:
        raise SystemExit('missing asset placeholder: ' + token)
    helpers = helpers.replace(token, value)

header = """/**
 * dsh-companionship — dsh-companionship
 * A session-aware desk pet that floats just above the conversation composer.
 * It registers in the composer dock slot for session standard props, then
 * portals its stage to document.body and anchors it to [data-composer-seat].
 *
 * Character artwork: RYANFFY/deepseek-dafeiyu-pet (character Dafeiyu, CC BY-NC-SA 4.0).
 * Action clips: luweiyabo/dsh-whale-pet (CC BY-NC-SA 4.0).
 * See THIRD_PARTY_NOTICES.md.
 *
 * The pet reads Session status and Chat runtime state through slot standard props:
 *   useSessionStatus -> running / pendingInteraction / unread failure
 *   useChat          -> running tool calls and partial assistant blocks
 * It makes no network requests; local state stays in localStorage.
 */
window.__ModuleLoader__.load({
  id: 'dsh-dafeiyu-companionship',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const h = React.createElement
    const { Fragment } = React
    const { useEffect, useLayoutEffect, useRef, useState } = React

    const NS = 'fatfishDuty'
    const zh = %s
    const en = %s
    const CSS = %s

""" % (
    json.dumps(zh, ensure_ascii=False),
    json.dumps(en, ensure_ascii=False),
    json.dumps(css, ensure_ascii=False),
)

out = header + helpers + '\n\n' + component + '\n\n' + footer + '\n  },\n})\n'
if '__ART_DATA_URI__' in out or '__ACTION_' in out or '__ZH_DICT__' in out or '__EN_DICT__' in out:
    raise SystemExit('placeholder left in built client.js')

target = os.path.join(ROOT, 'client.js')
with open(target, 'w', encoding='utf-8', newline='\n') as f:
    f.write(out)
print('wrote', target, len(out), 'chars; dict keys', len(zh))
