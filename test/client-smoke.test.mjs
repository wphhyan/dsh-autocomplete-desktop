import assert from 'node:assert/strict'
import { findNodes, flatText } from './helpers/tree.mjs'

// ---- tiny hook harness (no real DOM / React needed) -------------------------
const refs = []
let hookIndex = 0
let pendingEffects = []
const fakeReact = {
  Fragment: 'Fragment',
  createElement(type, props, ...children) { return { type, props: props || {}, children } },
  useSyncExternalStore(_subscribe, getSnapshot) { hookIndex += 1; return getSnapshot() },
  useEffect(fn, deps) { const idx = hookIndex; hookIndex += 1; pendingEffects.push({ idx, fn, deps }) },
  useRef(initial) { const idx = hookIndex; hookIndex += 1; if (!(idx in refs)) refs[idx] = { current: initial }; return refs[idx] },
  useCallback(fn) { hookIndex += 1; return fn },
}
function render(comp, props) {
  hookIndex = 0
  pendingEffects = []
  const tree = comp(props)
  return { tree, effects: pendingEffects.slice() }
}

const listeners = { window: {}, document: {} }
const fetchLog = []
const state = { settingsEpoch: 'test', settingsRevision: 0, settingsReady: false, enabled: false, predictOnOpen: true, contextTurns: 3, memory: true }
let fetchImpl = async (url, init = {}) => {
  fetchLog.push({ url: String(url), method: init.method || 'GET', body: init.body })
  if (url === '/composer-autocomplete/state') {
    const { init: boot, ...patch } = JSON.parse(init.body)
    if (!boot || !state.settingsReady) Object.assign(state, patch, { settingsReady: true, settingsRevision: state.settingsRevision + 1 })
    return { ok: true, json: async () => ({ ok: true, ...state }) }
  }
  if (String(url).includes('/composer-autocomplete/fx')) {
    return { ok: true, json: async () => ({ ok: true, base: 'USD', quote: 'CNY', rate: 7.2, source: 'test', fetchedAt: 1700000000000, stale: false }) }
  }
  if (String(url).includes('/suggestion?sessionId=s1')) {
    return { ok: true, json: async () => ({ ok: true, ...state, status: 'ready', suggestion: { id: 7, text: '继续测试 B。' } }) }
  }
  return { ok: true, json: async () => ({ ok: true, enabled: true }) }
}
globalThis.fetch = (...args) => fetchImpl(...args)
const storage = new Map()
globalThis.window = {
  __ModuleLoader__: { load(def) { globalThis.__captured = def } },
  localStorage: { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)) },
  addEventListener(type, fn) { listeners.window[type] = fn },
  removeEventListener(type) { delete listeners.window[type] },
}
globalThis.document = {
  activeElement: null,
  addEventListener(type, fn) { listeners.document[type] = fn },
  removeEventListener(type) { delete listeners.document[type] },
}
await import('../client.js')
const def = globalThis.__captured
assert.equal(def.id, 'dsh-autocomplete-desktop')
const mod = def.factory((name) => { if (name === 'react') return fakeReact; throw new Error('unexpected require: ' + name) })
assert.deepEqual(mod.inject, ['slots', 'locale'])

const locales = []
const slotRegistrations = []
const injectors = new Map()
const cleanups = []
let nextEffectId = 0
const ctx = {
  locale: {
    register(ns, lang, dict) { locales.push({ ns, lang, dict }); return () => {} },
    bind(ns) { return (key) => ns + ':' + key },
  },
  slots: {
    inject(ownerKey, cb) { injectors.set(ownerKey, cb) },
    register(options, component) {
      const id = ++nextEffectId
      slotRegistrations.push({ id, options, component })
      return () => { const i = slotRegistrations.findIndex((r) => r.id === id); if (i >= 0) slotRegistrations.splice(i, 1) }
    },
  },
  effect(fn) { const dispose = fn(); if (typeof dispose === 'function') cleanups.push(dispose) },
}
mod.apply(ctx)
assert.ok(locales.some((l) => l.ns === 'composer-autocomplete' && l.lang === 'zh'))
assert.ok(locales.some((l) => l.ns === 'composer-autocomplete' && l.lang === 'en'))
for (const { lang, dict } of locales) {
  for (const code of ['TIMEOUT', 'NO_MODEL', 'NO_RESULT', 'LLM_UNAVAILABLE', 'AUTH_FAILED', 'RATE_LIMITED',
    'MODEL_UNAVAILABLE', 'PROVIDER_ERROR', 'ACCOUNT_QUOTA', 'DAILY_BUDGET', 'DAILY_CALL_LIMIT', 'PRICE_REQUIRED',
    'NO_SESSION_MODEL', 'CONFIG_READ_FAILED', 'CONFIG_RECOVERY_FAILED', 'CONFIG_CONFLICT',
    'CONFIG_WRITE_FAILED', 'STATS_READ_FAILED', 'STATS_WRITE_FAILED']) {
    assert.ok(dict[code], lang + ' translation missing for ' + code)
  }
  assert.match(dict.statsVariants, /累计|all-time/i)
}
assert.ok(listeners.window.keydown, 'global keydown capture / bubble listener installed')
const disposeInject = injectors.get('conversation.input.left')()
const placeholderInject = injectors.get('conversation.input.placeholder')
assert.equal(typeof placeholderInject, 'function', 'dynamic placeholder is registered through slots.inject')
let placeholderDisposer = placeholderInject()
const toggleReg = slotRegistrations.find((r) => r.options.name === 'conversation.input.left')
assert.ok(toggleReg, 'toolbar slot registered')
assert.equal(toggleReg.options.id, 'composer-autocomplete-toggle')
assert.equal(toggleReg.options.order, 21)

// initial render: off
let out = render(toggleReg.component, { sessionId: 's1', inputActions: {} })
let button = out.tree.children.find((c) => c && c.type === 'button')
assert.ok(button, 'renders a button')
assert.equal(button.props['aria-pressed'], false)
assert.equal(button.props['data-on'], undefined)
assert.equal(button.props.title, 'composer-autocomplete:toggleOffTitle')

await new Promise(resolve => setImmediate(resolve))
assert.equal(state.settingsReady, true)
const bootBody = JSON.parse(fetchLog.find(f => f.url.endsWith('/state')).body)
assert.equal('memory' in bootBody, false)
assert.equal('contextTurns' in bootBody, false)
assert.equal(state.contextTurns, 3)
assert.equal(state.memory, true)
assert.equal(state.enabled, false)
// click → on
button.props.onClick()
out = render(toggleReg.component, { sessionId: 's1', inputActions: {} })
button = out.tree.children.find((c) => c && c.type === 'button')
assert.equal(button.props['aria-pressed'], true)
assert.equal(button.props['data-on'], '1')
assert.equal(storage.get('dsh-composer-autocomplete:enabled'), '1')
assert.ok(fetchLog.some((f) => f.url === '/composer-autocomplete/state' && JSON.parse(f.body).enabled === true), 'toggle pushes enabled state to host')
assert.ok(fetchLog.some((f) => f.url === '/composer-autocomplete/state' && JSON.parse(f.body).predictOnOpen === true), 'state push also carries the open-session preference')

// run effects: first poll
const effectCleanups = []
for (const eff of out.effects) { const d = eff.fn(); if (typeof d === 'function') effectCleanups.push(d) }
await new Promise((resolve) => setTimeout(resolve, 30))

let ghostReg = slotRegistrations.find((r) => r.options.name === 'conversation.input.placeholder')
assert.ok(ghostReg, 'placeholder chain entry registered once a suggestion is polled')
assert.equal(typeof ghostReg.options.select, 'function')
assert.equal(ghostReg.options.select({ sessionId: 'other' }), null)
assert.deepEqual(ghostReg.options.select({ sessionId: 's1' }), { sessionId: 's1' })
assert.ok(fetchLog.some(f => f.url === '/composer-autocomplete/suggestion?sessionId=s1'), 'poll only identifies the session')

// render ghost component
refs.length = 0
const ghostOut = render(ghostReg.component, { matched: { sessionId: 's1' }, sessionId: 's1', inputActions: { setDraft() {} } })
assert.equal(ghostOut.tree.type, 'span')
assert.equal(ghostOut.tree.props.className, 'dsh-ca-ghost')
assert.equal(ghostOut.tree.children[0], '继续测试 B。')
assert.equal(ghostOut.tree.children[1]?.type, 'kbd', 'ghost renders a subtle Tab keycap hint')
assert.equal(ghostOut.tree.children[1]?.props?.className, 'dsh-ca-tab-hint')

// Tab accept path: fake the DOM root and active element, then fire the registered keydown listener.
let drafted = null
const root = { contains: (el) => el === fakeActive }
const fakeActive = { isContentEditable: true, textContent: '' }
// ghostDom is populated by GhostText's useEffect; without a real DOM ref it stays empty.
// So drive the component's ref manually: attach a fake element and run its effect.
const ghostInstanceRefsStart = refs.length
refs.length = 0
hookIndex = 0
pendingEffects = []
// Re-render ghost so index 0 is useSyncExternalStore, index 1 is useRef
const tree2 = ghostReg.component({ matched: { sessionId: 's1' }, sessionId: 's1', inputActions: { setDraft(t) { drafted = t } } })
assert.equal(tree2.type, 'span')
refs[1].current = { parentElement: root, querySelector: () => null }
// root must offer querySelector for the climbing loop
root.querySelector = () => ({})
pendingEffects[0].fn()
document.activeElement = fakeActive

// Non-empty composer (including real whitespace) must NOT be overwritten by Tab even if GhostText is still mounted.
for (const nonEmpty of ['用户正在打字', ' ']) {
  fakeActive.textContent = nonEmpty
  let nonEmptyPrevented = false
  listeners.window.keydown({ defaultPrevented: false, isComposing: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, key: 'Tab', preventDefault() { nonEmptyPrevented = true }, stopPropagation() {} })
  assert.equal(drafted, null, 'Tab does not overwrite a non-empty composer: ' + JSON.stringify(nonEmpty))
  assert.equal(nonEmptyPrevented, false)
}
// Trailing newline / zero-width character left by contenteditable <br> still counts as empty.
fakeActive.textContent = '\n\u200B'

let prevented = false
listeners.window.keydown({ defaultPrevented: false, isComposing: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, key: 'Tab', preventDefault() { prevented = true }, stopPropagation() {} })
assert.equal(drafted, '继续测试 B。', 'Tab accepts the suggestion into the draft')
assert.equal(prevented, true, 'Tab default is prevented only when accepted')
// Accepting must NOT destroy the suggestion: it stays alive for this round so
// clearing the draft brings the ghost back. No /dismiss, placeholder entry stays.
assert.ok(slotRegistrations.some((r) => r.id === ghostReg.id), 'placeholder registration survives accept')
assert.ok(!fetchLog.some((f) => f.url === '/composer-autocomplete/dismiss'), 'no dismiss sent to host after accept')
const { receipt, ...tabReport } = JSON.parse(fetchLog.find(f => f.url === '/composer-autocomplete/provenance').body)
assert.match(receipt, /^[a-zA-Z0-9_-]{1,64}$/)
assert.deepEqual(tabReport,
  { sessionId: 's1', kind: 'accept', suggestionId: 7, epoch: state.settingsEpoch, text: '继续测试 B。' })
assert.equal(button.props['aria-pressed'], true)

// Clearing a contenteditable back to a trailing newline from a child node retracts via undo.
const provenanceBeforeUndo = fetchLog.filter(f => f.url === '/composer-autocomplete/provenance').length
fakeActive.textContent = '\n'
listeners.window.input({ inputType: 'deleteContentBackward', target: { closest: () => fakeActive } })
const undoCalls = fetchLog.filter(f => f.url === '/composer-autocomplete/provenance').slice(provenanceBeforeUndo)
assert.equal(undoCalls.length, 1, 'undo receipt sent when child input empties contenteditable to trailing newline')
assert.equal(JSON.parse(undoCalls[0].body).kind, 'undo')
fakeActive.textContent = ''

// ---- settings section: render, inspect switches, and toggle escDismiss ----
function findButtons(node, out = []) {
  if (!node || typeof node !== 'object') return out
  if (node.type === 'button') out.push(node)
  if (Array.isArray(node.children)) for (const c of node.children) findButtons(c, out)
  return out
}
function findSwitches(node) {
  return findNodes(node, (n) => n.type === 'button' && n.props?.role === 'switch')
}
function findRadios(node) {
  // The context-round selector only; the currency toggle has its own radio group.
  return findNodes(node, (n) => n.type === 'button' && n.props?.role === 'radio' &&
    !String(n.props?.className || '').includes('dsh-ca-currency-btn'))
}
injectors.get('settings.section')()
injectors.get('settings.section.icon')()
const settingsReg = slotRegistrations.find((r) => r.options.name === 'settings.section')
assert.ok(settingsReg, 'settings.section registered')
assert.equal(settingsReg.options.id, 'composer-autocomplete')
assert.equal(settingsReg.options.label(), 'composer-autocomplete:settingsNav')
const iconReg = slotRegistrations.find((r) => r.options.name === 'settings.section.icon')
assert.ok(iconReg, 'settings.section.icon registered')
assert.equal(render(iconReg.component, { size: 16, active: true }).tree.type, 'svg')

// bundle page (the Plugins detail page): the same switches render inline there
injectors.get('plugins.bundle.config')()
const bundleCfgReg = slotRegistrations.find((r) => r.options.name === 'plugins.bundle.config')
assert.ok(bundleCfgReg, 'plugins.bundle.config registered')
assert.equal(bundleCfgReg.options.key, 'dsh-autocomplete-desktop')
assert.equal(render(bundleCfgReg.component, { view: 'summary' }).tree, null, 'bundle config renders only for the page view')
const bundleOut = render(bundleCfgReg.component, { view: 'page' })
assert.equal(typeof bundleOut.tree.type, 'function', 'bundle config renders the settings component')
const bundleInner = render(bundleOut.tree.type, bundleOut.tree.props || {})
const bundleSwitches = findSwitches(bundleInner.tree)
assert.equal(bundleSwitches.length, 6, 'bundle page exposes all six switches directly')
assert.deepEqual(bundleSwitches.map((b) => b.props['aria-checked']), [true, true, true, true, undefined, false])
assert.equal(findRadios(bundleInner.tree).length, 5, 'bundle page also exposes the 1–5 context-round selector')
assert.ok(flatText(bundleInner.tree).includes('settingsTitle'))
assert.ok(flatText(bundleInner.tree).includes('settingsOpenLabel'), 'third option labels the open-session prediction')
assert.ok(flatText(bundleInner.tree).includes('settingsTurnsLabel'), 'bundle page labels the context-round option')
assert.ok(flatText(bundleInner.tree).includes('settingsMemoryLabel'), 'bundle page labels short-term memory')

let settingsOut = render(settingsReg.component, {})
let switches = findSwitches(settingsOut.tree)
assert.equal(switches.length, 6, 'settings include secret redaction and opt-in personalization')
assert.equal(switches[0].props['aria-checked'], true, 'master switch mirrors enabled=true')
assert.equal(switches[1].props['aria-checked'], true, 'escDismiss defaults to true')
assert.equal(switches[2].props['aria-checked'], true, 'openSession defaults to true')
assert.equal(switches[3].props['aria-checked'], true, 'short-term memory defaults to on')
assert.equal(switches[0].props.role, 'switch')
const initialRadios = findRadios(settingsOut.tree)
assert.equal(initialRadios.length, 5, 'context rounds offers 1, 2, 3, 4 and 5')
assert.deepEqual(initialRadios.map((b) => b.props['aria-checked']), [false, false, true, false, false], 'default context depth is 3 rounds')
assert.ok(initialRadios[2].props.style.background.includes('brand-primary'), 'selected round uses the theme brand color')
assert.ok(flatText(initialRadios[4]).includes('5'), 'fifth button is labelled 5')
// The switch must be visibly self-describing without depending on a stylesheet:
// inline layout, a real track + thumb element (no ::after), and an on/off word.
assert.equal(switches[0].props.style.display, 'inline-flex', 'switch layout is inline, not stylesheet-only')
assert.equal(switches[0].props.style.cursor, 'pointer')
// (the fake locale returns "namespace:key"; the real zh dictionary maps switchOn → 已开启)
assert.ok(flatText(switches[0]).includes(':switchOn'), 'active switch shows its state word')
assert.ok(flatText(switches[1]).includes(':switchOn'))
const track0 = findNodes(switches[0], (n) => n.props?.className === 'dsh-ca-switch-track')[0]
const thumb0 = findNodes(switches[0], (n) => n.props?.className === 'dsh-ca-switch-thumb')[0]
assert.ok(track0 && track0.props.style.width === '42px' && track0.props.style.height === '24px', 'visible track element with fixed size')
assert.ok(thumb0 && thumb0.props.style.width === '18px' && thumb0.props.style.borderRadius === '50%', 'visible thumb element, not a pseudo-element')
assert.ok(thumb0.props.style.transform === 'translateX(18px)', 'thumb moves right when checked')
assert.ok(/var\(--dsw-alias-/.test(track0.props.style.background), 'track uses a theme token')

// Open-session prediction only changes via an explicit /state update.
switches[2].props.onClick()
assert.equal(JSON.parse(storage.get('dsh-composer-autocomplete:prefs')).openSession, false)
settingsOut = render(settingsReg.component, {})
assert.equal(findSwitches(settingsOut.tree)[2].props['aria-checked'], false)
assert.ok(flatText(findSwitches(settingsOut.tree)[2]).includes(':switchOff'))
const outPrefOff = render(toggleReg.component, { sessionId: 's1', inputActions: {} })
for (const eff of outPrefOff.effects) { const d = eff.fn(); if (typeof d === 'function') effectCleanups.push(d) }
await new Promise((resolve) => setTimeout(resolve, 25))
assert.ok(fetchLog.some((f) => f.url === '/composer-autocomplete/state' && JSON.parse(f.body).predictOnOpen === false), 'turning the option off pushes predictOnOpen=false')
assert.equal(state.predictOnOpen, false)
// turn it back on
findSwitches(render(settingsReg.component, {}).tree)[2].props.onClick()
assert.equal(JSON.parse(storage.get('dsh-composer-autocomplete:prefs')).openSession, true)
const outPrefOn = render(toggleReg.component, { sessionId: 's1', inputActions: {} })
for (const eff of outPrefOn.effects) { const d = eff.fn(); if (typeof d === 'function') effectCleanups.push(d) }
await new Promise((resolve) => setTimeout(resolve, 25))
assert.equal(state.predictOnOpen, true)

// turn Esc-dismiss OFF → Esc must be left to DSH, suggestion must stay alive
switches[1].props.onClick()
assert.deepEqual(JSON.parse(storage.get('dsh-composer-autocomplete:prefs')), { escDismiss: false, openSession: true, contextTurns: 3, memory: true, contextVersion: 1 })
settingsOut = render(settingsReg.component, {})
assert.equal(findSwitches(settingsOut.tree)[1].props['aria-checked'], false)
assert.ok(flatText(findSwitches(settingsOut.tree)[1]).includes(':switchOff'), 'checked=false renders the off word')
assert.equal(findNodes(findSwitches(settingsOut.tree)[1], (n) => n.props?.className === 'dsh-ca-switch-thumb')[0].props.style.transform, 'translateX(0px)')
let preventedPass = false
listeners.window.keydown({ defaultPrevented: false, isComposing: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, key: 'Escape', preventDefault() { preventedPass = true }, stopPropagation() {} })
assert.equal(preventedPass, false, 'with escDismiss=false Esc is not intercepted')
assert.ok(slotRegistrations.some((r) => r.id === ghostReg.id), 'suggestion survives Esc when escDismiss=false')
assert.ok(!fetchLog.some((f) => f.url === '/composer-autocomplete/dismiss'), 'no dismiss sent when Esc is disabled')

// turn Esc-dismiss back ON
findSwitches(render(settingsReg.component, {}).tree)[1].props.onClick()
assert.deepEqual(JSON.parse(storage.get('dsh-composer-autocomplete:prefs')), { escDismiss: true, openSession: true, contextTurns: 3, memory: true, contextVersion: 1 })

// context rounds selector: choose 1 round → persisted, visible, and sent to
// the Host through /state only.
{
  let view = render(settingsReg.component, {})
  const radios = findRadios(view.tree)
  assert.equal(typeof radios[0].props.onClick, 'function')
  radios[0].props.onClick()
  const saved = JSON.parse(storage.get('dsh-composer-autocomplete:prefs'))
  assert.equal(saved.contextTurns, 1, 'clicking 1 stores contextTurns=1')
  assert.deepEqual({ ...saved, contextTurns: 3 }, { escDismiss: true, openSession: true, contextTurns: 3, memory: true, contextVersion: 1 }, 'changing rounds keeps the other prefs')
  view = render(settingsReg.component, {})
  const after = findRadios(view.tree)
  assert.deepEqual(after.map((b) => b.props['aria-checked']), [true, false, false, false, false], 'the chosen round is highlighted')
  assert.equal(after[0].props['aria-label'], 'composer-autocomplete:settingsTurnsLabel 1')
  assert.ok(flatText(after[0]).includes('1'), 'selected button shows its number')
  // the row keeps the same inline, pseudo-element-free styling
  assert.equal(after[0].props.style.cursor, 'pointer')
  assert.ok(/var\(--dsw-alias-/.test(after[0].props.style.background))

  const outTurns = render(toggleReg.component, { sessionId: 's1', inputActions: {} })
  for (const eff of outTurns.effects) { const d = eff.fn(); if (typeof d === 'function') effectCleanups.push(d) }
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.ok(fetchLog.some((f) => f.url === '/composer-autocomplete/state' && JSON.parse(f.body).contextTurns === 1), 'state push carries contextTurns=1')
  assert.equal(state.contextTurns, 1)
  // back to 3 rounds so later checks stay on defaults
  findRadios(render(settingsReg.component, {}).tree)[2].props.onClick()
  assert.equal(JSON.parse(storage.get('dsh-composer-autocomplete:prefs')).contextTurns, 3)
}

// short-term memory switch (compressed older rounds): on by default, toggling
// persists and is sent through /state only.
{
  let view = render(settingsReg.component, {})
  let sw = findSwitches(view.tree)
  assert.equal(sw[3].props['aria-checked'], true, 'memory starts on')
  assert.ok(flatText(sw[3]).includes(':switchOn'))
  assert.equal(sw[3].props.style.display, 'inline-flex', 'memory switch uses the same inline visible styling')
  sw[3].props.onClick()
  const saved = JSON.parse(storage.get('dsh-composer-autocomplete:prefs'))
  assert.equal(saved.memory, false, 'clicking memory stores memory=false')
  view = render(settingsReg.component, {})
  sw = findSwitches(view.tree)
  assert.equal(sw[3].props['aria-checked'], false)
  assert.ok(flatText(sw[3]).includes(':switchOff'))
  const outMemory = render(toggleReg.component, { sessionId: 's1', inputActions: {} })
  for (const eff of outMemory.effects) { const d = eff.fn(); if (typeof d === 'function') effectCleanups.push(d) }
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.ok(fetchLog.some((f) => f.url === '/composer-autocomplete/state' && JSON.parse(f.body).memory === false), 'state push carries memory=false')
  assert.equal(state.memory, false)
  findSwitches(render(settingsReg.component, {}).tree)[3].props.onClick()
  assert.equal(JSON.parse(storage.get('dsh-composer-autocomplete:prefs')).memory, true)
}

// Changing the context drops stale suggestions until the next successful poll.
await new Promise(resolve => setImmediate(resolve))
const refreshed = render(toggleReg.component, { sessionId: 's1', inputActions: {} })
for (const eff of refreshed.effects) { const d = eff.fn(); if (typeof d === 'function') effectCleanups.push(d) }
await new Promise(resolve => setImmediate(resolve))
const refreshedGhost = slotRegistrations.find(r => r.options.name === 'conversation.input.placeholder' && r.options.select({ sessionId: 's1' }))
assert.ok(refreshedGhost)
refs.length = 0
const restored = render(refreshedGhost.component, { sessionId: 's1', inputActions: { setDraft(t) { drafted = t } } })
refs[1].current = { parentElement: root, querySelector: () => null }
restored.effects[0].fn()
// Esc explicitly dismisses the refreshed suggestion.
let prevented2 = false
listeners.window.keydown({ defaultPrevented: false, isComposing: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, key: 'Escape', preventDefault() { prevented2 = true }, stopPropagation() {} })
assert.equal(prevented2, true, 'Esc is intercepted while the ghost is alive')
assert.ok(!slotRegistrations.some((r) => r.id === refreshedGhost.id), 'placeholder registration removed after Esc')
await new Promise((resolve) => setTimeout(resolve, 10))
assert.deepEqual(JSON.parse(fetchLog.find(f => f.url === '/composer-autocomplete/dismiss').body),
  { sessionId: 's1', id: 7, epoch: state.settingsEpoch })

// master switch in Settings drives the same enabled store as the toolbar button
switches = findSwitches(render(settingsReg.component, {}).tree)
assert.equal(switches[0].props['aria-checked'], true)
switches[0].props.onClick()
assert.equal(storage.get('dsh-composer-autocomplete:enabled'), '0', 'settings master switch turns autocomplete off')
assert.equal(findSwitches(render(settingsReg.component, {}).tree)[0].props['aria-checked'], false)
assert.ok(flatText(findSwitches(render(settingsReg.component, {}).tree)[0]).includes(':switchOff'))

// ---- prediction failure is surfaced inline (and as a toolbar dot) ----
findSwitches(render(settingsReg.component, {}).tree)[0].props.onClick()
assert.equal(storage.get('dsh-composer-autocomplete:enabled'), '1', 'master switch back on for error-hint test')
const previousFetch = fetchImpl
const errSid = 'err1'
const failure = { error: 'AUTH_FAILED', errorId: 12, errorModel: { provider: 'fixture', model: 'test-1' } }
fetchImpl = async (url, init = {}) => {
  if (String(url).includes('/suggestion?sessionId=' + errSid)) {
    fetchLog.push({ url: String(url), method: init.method || 'GET', body: init.body })
    return { ok: true, json: async () => ({ ok: true, ...state, status: 'error', suggestion: null, ...failure }) }
  }
  return previousFetch(url, init)
}
const errToggleOut = render(toggleReg.component, { sessionId: errSid, inputActions: {} })
for (const eff of errToggleOut.effects) { const d = eff.fn(); if (typeof d === 'function') effectCleanups.push(d) }
await new Promise((resolve) => setTimeout(resolve, 30))
const errReg = slotRegistrations.find((r) => r.options.name === 'conversation.input.placeholder' && r.options.select({ sessionId: errSid }))
assert.ok(errReg, 'an error also registers a placeholder entry so the hint is visible')
assert.equal(errReg.options.select({ sessionId: 'someone-else' }), null)
const errOut = render(errReg.component, { matched: { sessionId: errSid }, sessionId: errSid, inputActions: {} })
assert.equal(errOut.tree.props.className, 'dsh-ca-ghost dsh-ca-issue')
assert.match(flatText(errOut.tree), /:AUTH_FAILED/)
assert.match(errOut.tree.props.title, /fixture\/test-1/)
assert.ok(/error-primary/.test(errOut.tree.props.style.color), 'error hint uses the theme error color')
let errToggle = render(toggleReg.component, { sessionId: errSid, inputActions: {} })
let errButton = errToggle.tree.children.find((c) => c && c.type === 'button')
assert.ok(errButton.props.title.includes(':errorPrefix'), 'toolbar title explains the failure')
assert.equal(findNodes(errButton, (n) => n.props?.className === 'dsh-ca-toggle-issue').length, 1, 'toolbar shows a warning dot')

// Drive the error hint's DOM binding, then: Tab must not accept an error;
// Esc dismisses the hint via /dismiss and polling must not bring the same
// muted error back.
refs.length = 0
hookIndex = 0
pendingEffects = []
const errActive = { isContentEditable: true }
const errRoot = { contains: (el) => el === errActive, querySelector: () => ({}) }
let draftedErr = null
const errActions = { setDraft(v) { draftedErr = v } }
const errTree = errReg.component({ matched: { sessionId: errSid }, sessionId: errSid, inputActions: errActions })
assert.equal(errTree.props.className, 'dsh-ca-ghost dsh-ca-issue')
refs[1].current = { parentElement: errRoot, querySelector: () => null }
pendingEffects[0].fn()
document.activeElement = errActive
let errTabPrevented = false
listeners.window.keydown({ defaultPrevented: false, isComposing: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, key: 'Tab', preventDefault() { errTabPrevented = true }, stopPropagation() {} })
assert.equal(draftedErr, null, 'Tab never accepts an error as a suggestion')
assert.equal(errTabPrevented, false)
let errEscPrevented = false
listeners.window.keydown({ defaultPrevented: false, isComposing: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, key: 'Escape', preventDefault() { errEscPrevented = true }, stopPropagation() {} })
assert.equal(errEscPrevented, true, 'Esc dismisses the inline error hint')
assert.ok(!slotRegistrations.some((r) => r.id === errReg.id), 'error hint removed after Esc')
await new Promise((resolve) => setTimeout(resolve, 15))
assert.deepEqual(JSON.parse(fetchLog.filter(f => f.url === '/composer-autocomplete/dismiss').at(-1).body),
  { sessionId: errSid, errorId: failure.errorId, epoch: state.settingsEpoch })
assert.ok(!slotRegistrations.some((r) => r.options.name === 'conversation.input.placeholder' && r.options.select({ sessionId: errSid })), 'dismissed error stays hidden immediately')
await new Promise((resolve) => setTimeout(resolve, 700))
assert.ok(!slotRegistrations.some((r) => r.options.name === 'conversation.input.placeholder' && r.options.select({ sessionId: errSid })), 'muted error does not flicker back on the next poll')
errToggle = render(toggleReg.component, { sessionId: errSid, inputActions: {} })
errButton = errToggle.tree.children.find((c) => c && c.type === 'button')
assert.equal(findNodes(errButton, (n) => n.props?.className === 'dsh-ca-toggle-issue').length, 0, 'toolbar warning dot clears after dismissing the error')

// ---- v0.8 prediction quality panel: renders today's metrics, variant buckets and a reset button ----
{
  const baseFetch = fetchImpl
  const sampleToday = {
    quality: { reasons: {}, resolved: 0, accepted: 0, timingSamples: 0 },
    date: '2026-12-23', predictions: 12, pricedCalls: 8, partialPricedCalls: 3, dispatched: 12,
    outcomes: { PREDICTED: 11, ABSTAIN: 1, TIMEOUT: 0, ERROR: 0 }, modelCalls: 12,
    abstainRate: 1 / 12, acceptedUnchanged: 2, acceptedEdited: 1, ignored: 1, resolved: 4,
    unchangedRate: 0.5, editedRate: 0.25, ignoredRate: 0.25, savedChars: 37, avgLatencyMs: 842.4,
    tokens: { input: 1234, output: 234, cacheRead: 100, cacheWrite: 50, callsWithUsage: 12 }, estimatedCost: 0.004, costPer1000: 0.3333,
  }
  const sampleTotals = {
    ...sampleToday, predictions: 99, savedChars: 420,
  }
  const sampleStats = {
    ok: true, currency: '¥', persistent: true, promptVersion: 'V2.2',
    storage: { persistent: true, lastSavedAt: 123, lastSaveError: 'disk full /Users/private', loadedFromCorrupt: true },
    pricing: { configured: true, inputPerM: 2, outputPerM: 8, cacheReadPerM: 2 },
    dailyLimits: { calls: 12, budget: 2, spend: 0.32 },
    today: sampleToday, totals: sampleTotals,
    modelsAtCapacity: true,
    models: [{ ...sampleToday, key: 'abcdef0198765432', label: '#abcdef01' }],
    variants: [
      { key: 'turns=1;memory=off;prompt=V2.2', ...sampleToday, predictions: 9 },
      { key: 'turns=3;memory=on;prompt=V2.2', ...sampleToday, predictions: 3, avgLatencyMs: 900 },
    ],
  }
  let resetRequested = false
  fetchImpl = async (url, init = {}) => {
    const u = String(url)
    if (u === '/composer-autocomplete/stats') {
      fetchLog.push({ url: u, method: init.method || 'GET', body: init.body })
      return { ok: true, json: async () => sampleStats }
    }
    if (u === '/composer-autocomplete/stats/reset') {
      fetchLog.push({ url: u, method: init.method || 'GET', body: init.body })
      resetRequested = true
      return { ok: true, json: async () => ({ ok: true }) }
    }
    return baseFetch(url, init)
  }
  let view = render(settingsReg.component, {})
  assert.equal(view.effects.length, 1, 'settings page mounts one stats refresh effect')
  for (const eff of view.effects) { const d = eff.fn(); if (typeof d === 'function') effectCleanups.push(d) }
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.ok(fetchLog.some((f) => f.url === '/composer-autocomplete/stats'), 'settings page reads /stats')
  view = render(settingsReg.component, {})
  const text = flatText(view.tree)
  const usage = () => flatText(findNodes(view.tree, n => n.props?.className === 'dsh-ca-daily')[0])
  assert.match(usage(), /12 \/ 12.*:limitReached/)
  assert.ok(usage().includes('¥0.32 / ¥2.00'))
  assert.ok(usage().includes('8 / 12') && usage().includes(':incompletePricing'))
  assert.ok(text.includes(':modelLimitHint') && text.includes(':modelAliasHint'))
  assert.ok(text.includes(':statsTitle'), 'stats panel title')
  assert.ok(text.includes(':statsPredictions') && text.includes('12'), 'today prediction count')
  assert.ok(text.includes('50.0%'), 'unchanged rate formatted as percent')
  assert.ok(text.includes('25.0%'), 'edited and ignored rates formatted as percent')
  assert.ok(text.includes('842 ms'), 'average latency rounded to ms')
  assert.ok(text.includes('37') && text.includes(':statsSavedUnit'), 'saved typed characters')
  assert.ok(text.includes('¥0.3333'), 'cost per 1,000 predictions with configured currency')
  assert.ok(text.includes(':statsOutcomeAbstain') && text.includes(':statsTokensIn'), 'outcome breakdown and token counters')
  assert.ok(text.includes(':statsTokensIn') && text.includes('1384'), 'input token total includes uncached input + cache read + cache write')
  assert.ok(text.includes(':statsCacheRead') && text.includes(':statsCacheWrite'), 'cache read/write tokens are shown separately')
  assert.match(text, /:STATS_WRITE_FAILED/)
  assert.doesNotMatch(text, /disk full|private/)
  assert.match(text, /:coverage8 \/ 12/)
  assert.match(text, /:partialCoverage3/)
  assert.ok(text.includes(':statsCorruptRecovered'), 'recovery from a corrupt stats file is visible')
  assert.ok(text.includes(':variantTurns') && text.includes(':memoryOff') && text.includes(':memoryOn') && text.includes('V2.2'), 'variant buckets show rounds, memory flag and prompt version')
  assert.equal(findSwitches(view.tree).length, 6, 'stats panel adds no extra switches')
  // Today / All-time scope toggle
  const totalsTab = findNodes(view.tree, (n) => n.type === 'button' && n.props?.className?.includes('dsh-ca-scope-totals'))[0]
  assert.ok(totalsTab, 'totals scope tab present')
  totalsTab.props.onClick()
  view = render(settingsReg.component, {})
  const totalsText = flatText(view.tree)
  assert.ok(usage().includes('12 / 12'), 'daily card ignores the statistics range selector')
  assert.ok(totalsText.includes(':statsTitleTotals') && totalsText.includes('99') && totalsText.includes('420'), 'switching scope displays all-time totals')
  const todayTab = findNodes(view.tree, (n) => n.type === 'button' && n.props?.className?.includes('dsh-ca-scope-today'))[0]
  todayTab.props.onClick()
  view = render(settingsReg.component, {})
  // Two-step reset confirmation prevents accidental wipes
  const resetBtn = findNodes(view.tree, (n) => n.type === 'button' && n.props?.className === 'dsh-ca-stats-reset')[0]
  assert.ok(resetBtn, 'reset stats button present')
  assert.equal(resetBtn.props['data-armed'], undefined)
  resetBtn.props.onClick()
  await new Promise((resolve) => setTimeout(resolve, 15))
  assert.equal(resetRequested, false, 'first click arms confirmation without wiping stats yet')
  view = render(settingsReg.component, {})
  const armedBtn = findNodes(view.tree, (n) => n.type === 'button' && n.props?.className === 'dsh-ca-stats-reset')[0]
  assert.equal(armedBtn.props['data-armed'], '1', 'reset button enters armed state')
  assert.ok(flatText(armedBtn).includes(':statsResetConfirm'), 'armed reset button asks for confirmation')
  armedBtn.props.onClick()
  await new Promise((resolve) => setTimeout(resolve, 15))
  assert.equal(resetRequested, true, 'second click posts reset to the host')
  assert.ok(fetchLog.some((f) => f.url === '/composer-autocomplete/stats/reset' && f.method === 'POST' && JSON.parse(f.body).action === 'reset'), 'reset request carries action=reset')
  fetchImpl = baseFetch
}

// ---- v0.8.4: generating indicator on toolbar toggle + visibility pause ----
{
  const baseFetch = fetchImpl
  const busySid = 'busy1'
  let busyPolls = 0
  fetchImpl = async (url, init = {}) => {
    const u = String(url)
    if (u.includes('/suggestion?sessionId=' + busySid)) {
      busyPolls += 1
      fetchLog.push({ url: u, method: init.method || 'GET', body: init.body })
      return { ok: true, json: async () => ({ ok: true, ...state, status: 'generating', suggestion: null, error: null }) }
    }
    return baseFetch(url, init)
  }
  const busyOut = render(toggleReg.component, { sessionId: busySid, inputActions: {} })
  const stopBusy = busyOut.effects[0].fn()
  effectCleanups.push(stopBusy)
  await new Promise((resolve) => setTimeout(resolve, 30))
  const busyBtn = render(toggleReg.component, { sessionId: busySid, inputActions: {} }).tree.children.find((c) => c && c.type === 'button')
  assert.equal(busyBtn.props['data-busy'], '1', 'toolbar button marks data-busy while generating')
  assert.ok(busyBtn.props.title.includes(':toggleBusySuffix'), 'toolbar title notes generating state')

  // Hidden document pauses polling; becoming visible triggers an immediate refresh.
  document.hidden = true
  listeners.document.visibilitychange?.()
  const pollsWhenHidden = busyPolls
  await new Promise((resolve) => setTimeout(resolve, 420))
  assert.equal(busyPolls, pollsWhenHidden, 'polling stays paused while document is hidden')
  document.hidden = false
  listeners.document.visibilitychange?.()
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.ok(busyPolls > pollsWhenHidden, 'becoming visible resumes polling immediately')
  stopBusy()
  fetchImpl = baseFetch
}

// ---- v0.9.0: settings model selector & live pricing form ----
{
  const baseFetch = fetchImpl
  let savedConfigPosts = []
  let modelsRefreshed = false
  let failFirstRead = true
  let mockCfg = { provider: 'auto', model: 'auto', priceInputPerM: 0, priceOutputPerM: 0, priceCacheReadPerM: 0, currency: '¥' }
  fetchImpl = async (url, init = {}) => {
    const u = String(url)
    if (u.endsWith('/fx')) return { ok: true, json: async () => ({ ok: true, rate: 7.2 }) }
    if (u.startsWith('/composer-autocomplete/models')) {
      if (u.includes('refresh=1')) modelsRefreshed = true
      return {
        ok: true,
        json: async () => ({
          ok: true,
          provider: mockCfg.provider,
          model: mockCfg.model,
          models: [
            { provider: 'deepseek-account', id: 'deepseek-chat', name: 'DeepSeek Chat' },
            { provider: 'local', id: 'qwen-mini', name: 'Qwen Mini' },
          ],
        }),
      }
    }
    if (u === '/composer-autocomplete/config') {
      if ((init.method || 'GET') === 'POST') {
        const patch = JSON.parse(init.body)
        savedConfigPosts.push(patch)
        mockCfg = { ...mockCfg, ...patch }
        return { ok: true, json: async () => ({ ok: true, persisted: true, config: mockCfg, ...state }) }
      }
      if (failFirstRead) {
        failFirstRead = false
        throw new Error('PRIVATE_CONFIG_READ')
      }
      return { ok: true, json: async () => ({ ok: true, persistent: true, config: mockCfg }) }
    }
    return baseFetch(url, init)
  }
  let view = render(settingsReg.component, {})
  const stopCfg = view.effects[0].fn()
  effectCleanups.push(stopCfg)
  await new Promise(resolve => setImmediate(resolve))
  const failedLoad = render(settingsReg.component, {}).tree
  assert.match(flatText(failedLoad), /:configLoadError/)
  assert.ok(findSwitches(failedLoad)[4].props.disabled)
  assert.match(flatText(failedLoad), /:redactionUnknown/)
  assert.doesNotMatch(flatText(failedLoad), /PRIVATE_CONFIG_READ/)
  const retry = findNodes(failedLoad, n => n.type === 'button' && flatText(n).includes(':retryConfig'))[0]
  const reading = retry.props.onClick()
  const pending = render(settingsReg.component, {}).tree
  const pendingFields = findNodes(pending, n => n.type === 'select' || n.type === 'input' || n.props?.className?.includes('dsh-ca-pricing-save'))
  assert.ok(pendingFields.length >= 7 && pendingFields.every(n => n.props.disabled))
  await reading
  view = render(settingsReg.component, {})
  const select = findNodes(view.tree, (n) => n.type === 'select' && n.props?.className?.includes('dsh-ca-model-select'))[0]
  assert.equal(select.props.disabled, false)
  assert.ok(select, 'model select dropdown present')
  assert.equal(select.props.value, 'auto')
  const options = findNodes(select, (n) => n.type === 'option')
  assert.equal(options.length, 3, 'auto + 2 catalog models')
  // Select a specific model -> immediately posts to /config
  select.props.onChange({ target: { value: 'local\u0000qwen-mini' } })
  await new Promise((resolve) => setTimeout(resolve, 25))
  assert.deepEqual(savedConfigPosts[0], { provider: 'local', model: 'qwen-mini' })
  // Refresh models button calls /models?refresh=1
  const refreshBtn = findNodes(view.tree, (n) => n.type === 'button' && n.props?.className?.includes('dsh-ca-models-refresh'))[0]
  assert.ok(refreshBtn)
  refreshBtn.props.onClick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(modelsRefreshed, true)
  // Edit pricing fields and save
  view = render(settingsReg.component, {})
  const currencyButtons = (tree = view.tree) => findNodes(tree, (n) => n.type === 'button' && String(n.props?.className || '').includes('dsh-ca-currency-btn'))
  const currencyState = (tree = view.tree) => Object.fromEntries(currencyButtons(tree).map(b => [flatText(b), b.props['aria-checked']]))
  // Two icon radios, dollar on the left and yuan on the right; the selected one is highlighted.
  assert.deepEqual(currencyButtons().map(b => flatText(b)), ['$', '¥'])
  assert.deepEqual(currencyState(), { '¥': true, '$': false })
  assert.match(flatText(view.tree), /:pricingLabel · ¥\/[^ ]*:pricingUnit/, 'billing unit shows the selected currency')
  currencyButtons().find(b => flatText(b) === '$').props.onClick()
  view = render(settingsReg.component, {})
  assert.deepEqual(currencyState(), { '$': true, '¥': false })
  assert.ok(currencyButtons().find(b => flatText(b) === '$').props.className.includes('dsh-ca-currency-active'), 'selected icon highlighted')
  assert.match(flatText(view.tree), /:pricingLabel · \$\/[^ ]*:pricingUnit/, 'billing unit follows the selected currency')
  currencyButtons().find(b => flatText(b) === '¥').props.onClick()
  view = render(settingsReg.component, {})
  assert.deepEqual(currencyState(), { '¥': true, '$': false })
  assert.match(flatText(view.tree), /:pricingLabel · ¥\/[^ ]*:pricingUnit/)
  currencyButtons().find(b => flatText(b) === '$').props.onClick()
  view = render(settingsReg.component, {})
  const inInput = findNodes(view.tree, (n) => n.type === 'input' && n.props?.className?.includes('dsh-ca-price-input'))[0]
  const outInput = findNodes(view.tree, (n) => n.type === 'input' && n.props?.className?.includes('dsh-ca-price-output'))[0]
  const cacheInput = findNodes(view.tree, (n) => n.type === 'input' && n.props?.className?.includes('dsh-ca-price-cache'))[0]
  inInput.props.onChange({ target: { value: '1.5' } })
  outInput.props.onChange({ target: { value: '6' } })
  cacheInput.props.onChange({ target: { value: '0.15' } })
  view = render(settingsReg.component, {})
  const savePriceBtn = findNodes(view.tree, (n) => n.type === 'button' && n.props?.className?.includes('dsh-ca-pricing-save'))[0]
  savePriceBtn.props.onClick()
  await new Promise((resolve) => setTimeout(resolve, 25))
  assert.deepEqual(savedConfigPosts[1], { currency: '$', usdCny: 7.2, priceInputPerM: 1.5, priceOutputPerM: 6, priceCacheReadPerM: 0.15 })
  view = render(settingsReg.component, {})
  assert.ok(flatText(view.tree).includes(':configSaved'), 'shows saved feedback after updating pricing')
  const field = key => findNodes(render(settingsReg.component, {}).tree,
    n => n.props?.className === 'dsh-ca-input dsh-ca-price-' + key)[0].props
  const limits = () => findNodes(render(settingsReg.component, {}).tree,
    n => n.type === 'button' && flatText(n).includes(':saveLimits'))[0].props
  field('rateInput').onChange({ target: { value: '3.25' } })
  field('dailyCalls').onChange({ target: { value: '20' } })
  const saved = limits().onClick()
  field('dailyCalls').onChange({ target: { value: '30' } })
  await saved
  assert.deepEqual(savedConfigPosts.at(-1), { dailyCalls: 20 })
  assert.equal(field('rateInput').value, '3.25', 'saving limits preserves a model price draft')
  assert.equal(field('dailyCalls').value, '30', 'edits made after submission are retained')
  for (const error of ['CONFIG_WRITE_FAILED', 'write failed /Users/private']) {
    fetchImpl = async () => ({ ok: false, status: 500, json: async () => ({ ok: false, error }) })
    await limits().onClick()
    const text = flatText(render(settingsReg.component, {}).tree)
    assert.match(text, error === 'CONFIG_WRITE_FAILED' ? /:CONFIG_WRITE_FAILED/ : /:configSaveError/)
    assert.doesNotMatch(text, /private/)
    assert.equal(field('rateInput').value, '3.25')
  }
  stopCfg()
  fetchImpl = baseFetch
}

// Currency switching converts the price drafts at the live USD/CNY rate.
{
  const baseFetch = fetchImpl
  let refreshCount = 0
  let resolveRefresh
  let savedPost = null
  const mockCfg = {
    provider: 'local', model: 'qwen-mini-fx', currency: '¥',
    priceInputPerM: 7.2, priceOutputPerM: 14.4, priceCacheReadPerM: 0.72,
    rates: { '["local","qwen-mini-fx"]': [7.2, 14.4, 0.72] },
  }
  fetchImpl = async (url, init = {}) => {
    const u = String(url)
    if (u === '/composer-autocomplete/config') {
      if ((init.method || 'GET') === 'POST') { savedPost = JSON.parse(init.body); return { ok: true, json: async () => ({ ok: true, persisted: true, config: { ...mockCfg, ...savedPost } }) } }
      return { ok: true, json: async () => ({ ok: true, persistent: true, config: mockCfg }) }
    }
    if (u === '/composer-autocomplete/fx?refresh=1') {
      refreshCount++
      return new Promise(resolve => { resolveRefresh = resolve })
    }
    if (u.startsWith('/composer-autocomplete/fx')) {
      return { ok: true, json: async () => ({ ok: true, base: 'USD', quote: 'CNY', rate: 7.2, source: 'test', fetchedAt: 1700000000000, stale: false }) }
    }
    return baseFetch(url, init)
  }
  let view = render(settingsReg.component, {})
  const stop = view.effects[0].fn()
  effectCleanups.push(stop)
  await new Promise(resolve => setTimeout(resolve, 25))
  view = render(settingsReg.component, {})
  const price = key => findNodes(view.tree, (n) => n.type === 'input' && n.props?.className === 'dsh-ca-input dsh-ca-price-' + key)[0].props.value
  const currency = (symbol) => findNodes(view.tree, (n) => n.type === 'button' && String(n.props?.className || '').includes('dsh-ca-currency-btn') && flatText(n) === symbol)[0]
  assert.match(flatText(view.tree), /:fxRateLabel: 1 USD = 7\.2 CNY/, 'rate info shown')
  assert.equal(price('input'), '7.2')
  assert.equal(price('output'), '14.4')
  assert.equal(price('cache'), '0.72')
  assert.equal(price('rateInput'), '7.2')
  assert.equal(price('rateOutput'), '14.4')
  assert.equal(price('rateCache'), '0.72')
  const change = (key, value) => {
    findNodes(view.tree, n => n.props?.className === 'dsh-ca-input dsh-ca-price-' + key)[0].props.onChange({ target: { value } })
    view = render(settingsReg.component, {})
  }
  const saveButtons = () => findNodes(view.tree, n => n.type === 'button' && flatText(n).includes(':pricingSave'))
  for (const [key, restored] of [['input', '7.2'], ['output', '14.4'], ['cache', '0.72']]) {
    for (const invalid of ['', '  ', '-1', 'Infinity', '1000001']) {
      change(key, invalid)
      assert.equal(saveButtons()[0].props.disabled, true)
      saveButtons()[0].props.onClick()
      assert.equal(savedPost, null, 'invalid general prices must never save as zero')
    }
    change(key, '0')
    assert.equal(saveButtons()[0].props.disabled, false, 'explicit zero is valid')
    change(key, restored)
  }
  // A real edit blocks conversion, but returning to the saved amount
  // (including an equivalent decimal) must not require a no-op save.
  for (const [key, restored] of [['dailyBudget', '0.00'], ['rateInput', '7.20']]) {
    change(key, '1')
    currency('$').props.onClick()
    view = render(settingsReg.component, {})
    assert.equal(currency('¥').props['aria-checked'], true)
    assert.match(flatText(view.tree), /:saveCurrencyFirst/)
    change(key, '')
    if (key === 'rateInput') assert.equal(saveButtons()[1].props.disabled, true)
    assert.match(flatText(view.tree), /:saveCurrencyFirst/, 'blank is not a saved zero')
    change(key, restored)
    assert.doesNotMatch(flatText(view.tree), /:saveCurrencyFirst/)
  }
  // ¥ → $: divide by the rate (both general and selected-model drafts).
  currency('$').props.onClick()
  view = render(settingsReg.component, {})
  assert.equal(currency('$').props['aria-checked'], true)
  assert.equal(price('input'), '1')
  assert.equal(price('output'), '2')
  assert.equal(price('cache'), '0.1')
  assert.equal(price('rateInput'), '1')
  assert.equal(price('rateOutput'), '2')
  assert.equal(price('rateCache'), '0.1')
  assert.equal(saveButtons()[1].props.disabled, true, 'cannot post model prices in an unsaved currency')
  change('input', '2')
  change('input', '1.00')
  assert.match(flatText(view.tree), /:pricingLabel · \$\/[^ ]*:pricingUnit/)
  // $ → ¥: multiply back by the rate.
  currency('¥').props.onClick()
  view = render(settingsReg.component, {})
  assert.equal(price('input'), '7.2')
  assert.equal(price('output'), '14.4')
  assert.equal(price('cache'), '0.72')
  assert.equal(price('rateInput'), '7.2')
  // Convert to dollars again and save: the posted prices are the converted drafts.
  currency('$').props.onClick()
  view = render(settingsReg.component, {})
  const refresh = () => findNodes(render(settingsReg.component, {}).tree,
    n => n.props?.className?.includes('dsh-ca-fx-refresh'))[0]
  refresh().props.onClick()
  assert.equal(refresh().props.disabled, true)
  refresh().props.onClick()
  assert.equal(refreshCount, 1)
  resolveRefresh({ ok: true, json: async () => ({ ok: true, rate: 8, source: 'test', fetchedAt: 1700000000100 }) })
  await new Promise(resolve => setImmediate(resolve))
  view = render(settingsReg.component, {})
  assert.equal(refresh().props.disabled, false)
  assert.ok(flatText(view.tree).includes('1 USD = 8 CNY'))
  assert.ok(flatText(view.tree).includes('1 USD = 7.2 CNY'))
  assert.equal(price('input'), '1')
  assert.equal(savedPost, null)
  refresh().props.onClick()
  resolveRefresh({ ok: false, json: async () => ({ ok: false }) })
  await new Promise(resolve => setImmediate(resolve))
  view = render(settingsReg.component, {})
  assert.ok(flatText(view.tree).includes('1 USD = 8 CNY') && flatText(view.tree).includes(':fxStale'))
  findNodes(view.tree, (n) => n.type === 'button' && n.props?.className?.includes('dsh-ca-pricing-save'))[0].props.onClick()
  await new Promise(resolve => setTimeout(resolve, 25))
  assert.deepEqual(savedPost, { currency: '$', usdCny: 7.2 })
  stop()
  fetchImpl = baseFetch
}

// When the rate refresh fails, the last known rate stays usable but is marked stale.
{
  const baseFetch = fetchImpl
  const mockCfg = { provider: 'auto', model: 'auto', currency: '¥', priceInputPerM: 7.2, priceOutputPerM: 14.4, priceCacheReadPerM: 0.72 }
  fetchImpl = async (url, init = {}) => {
    const u = String(url)
    if (u === '/composer-autocomplete/config') return { ok: true, json: async () => ({ ok: true, persistent: true, config: mockCfg }) }
    if (u.startsWith('/composer-autocomplete/fx')) return { ok: false, status: 502, json: async () => ({ ok: false, error: 'FX_FETCH_FAILED', rate: null }) }
    return baseFetch(url, init)
  }
  let view = render(settingsReg.component, {})
  const stop = view.effects[0].fn()
  effectCleanups.push(stop)
  await new Promise(resolve => setTimeout(resolve, 25))
  view = render(settingsReg.component, {})
  const currency = (symbol) => findNodes(view.tree, (n) => n.type === 'button' && String(n.props?.className || '').includes('dsh-ca-currency-btn') && flatText(n) === symbol)[0]
  assert.match(flatText(view.tree), /:fxStale/, 'stale cached rate is flagged')
  currency('$').props.onClick()
  await new Promise(resolve => setTimeout(resolve, 10))
  view = render(settingsReg.component, {})
  assert.equal(currency('$').props['aria-checked'], true)
  assert.equal(findNodes(view.tree, (n) => n.props?.className === 'dsh-ca-input dsh-ca-price-input')[0].props.value, '0.9', 'last successful rate (8) still converts 7.2 after refresh failure')
  stop()
  fetchImpl = baseFetch
}

// Storage faults must not turn startup defaults into editable data or erase stats.
{
  const baseFetch = fetchImpl
  let unreadable = true
  const requests = []
  fetchImpl = async (url, init = {}) => {
    const reply = (data, status = 200) => ({ ok: status === 200, status, json: async () => data })
    if (url.endsWith('/storage/retry')) {
      assert.equal(init.method, 'POST')
      requests.push(JSON.parse(init.body))
      if (requests.length === 1) return reply({ ok: false, error: 'CONFIG_RECOVERY_FAILED', detail: '/Users/private' }, 503)
      unreadable = false
      return reply({ ok: true })
    }
    if (url.endsWith('/config')) {
      if (init.method === 'POST') requests.push('unexpected save')
      return reply({ ok: true, configRevision: 0, settingsEpoch: 'fresh',
        readError: unreadable ? 'CONFIG_READ_FAILED' : null,
        config: unreadable ? {} : { dailyBudget: 2, provider: 'fixture', model: 'pinned' } })
    }
    if (url.endsWith('/stats')) return reply({ ok: true, today: { predictions: unreadable ? 0 : 71 },
      storage: { readError: unreadable ? 'STATS_READ_FAILED' : null } })
    return baseFetch(url, init)
  }
  const page = () => render(settingsReg.component, {}).tree
  const action = key => findNodes(page(), n => n.type === 'button' && flatText(n).includes(':' + key))[0]?.props
  const stop = render(settingsReg.component, {}).effects[0].fn()
  await new Promise(resolve => setImmediate(resolve))
  assert.match(flatText(page()), /:CONFIG_READ_FAILED/)
  assert.match(flatText(page()), /:STATS_READ_FAILED/)
  assert.ok(findNodes(page(), n => ['input', 'select'].includes(n.type)).every(n => n.props.disabled))
  assert.equal(action('statsReset'), undefined)
  action('saveLimits').onClick()
  action('backupReset').onClick()
  assert.deepEqual(requests, [])
  await action('confirmBackupReset').onClick()
  assert.deepEqual(requests, [{ action: 'backup-reset', target: 'config' }])
  assert.match(flatText(page()), /:CONFIG_RECOVERY_FAILED/)
  assert.doesNotMatch(flatText(page()), /private/)
  await action('retryStorage').onClick()
  assert.deepEqual(requests[1], { action: 'retry' })
  assert.doesNotMatch(flatText(page()), /:CONFIG_READ_FAILED|:STATS_READ_FAILED|:CONFIG_RECOVERY_FAILED/)
  assert.match(flatText(page()), /:statsPredictions71/)
  assert.equal(findNodes(page(), n => n.props?.className?.includes('dsh-ca-price-dailyBudget'))[0].props.value, '2')
  assert.equal(findNodes(page(), n => n.type === 'select')[0].props.value, 'fixture\u0000pinned')
  assert.equal(requests.length, 2)
  stop()
  fetchImpl = baseFetch
}

// ---- v1.0.0: EventSource SSE push & automatic fallback to polling on error ----
{
  const baseFetch = fetchImpl
  const sseSid = 'sse-client'
  const createdStreams = []
  let pollFallbackCount = 0
  class FakeEventSource {
    constructor(url) {
      this.url = url
      this.closed = false
      this.listeners = new Map()
      createdStreams.push(this)
    }
    addEventListener(type, fn) { this.listeners.set(type, fn) }
    emit(type, payload) { this.listeners.get(type)?.(payload) }
    close() { this.closed = true }
  }
  globalThis.EventSource = FakeEventSource
  fetchImpl = async (url, init = {}) => {
    const u = String(url)
    if (u.includes('/suggestion?sessionId=' + sseSid)) {
      pollFallbackCount += 1
      return { ok: true, json: async () => ({ ok: true, ...state, status: 'ready', suggestion: { id: 202, text: '回退轮询拿到建议' } }) }
    }
    return baseFetch(url, init)
  }
  const sseOut = render(toggleReg.component, { sessionId: sseSid, inputActions: {} })
  const stopSse = sseOut.effects[0].fn()
  effectCleanups.push(stopSse)
  assert.equal(createdStreams.length, 1, 'opens EventSource when available')
  assert.ok(createdStreams[0].url.includes('/composer-autocomplete/events?sessionId=' + sseSid))
  assert.equal(pollFallbackCount, 0, 'no polling while SSE is active')

  const pushError = payload => createdStreams[0].emit('state', { data: JSON.stringify({
    ok: true, ...state, status: 'error', ...payload,
  }) })
  const errorHint = () => slotRegistrations.find(r =>
    r.options.name === 'conversation.input.placeholder' && r.options.select({ sessionId: sseSid }))
  const esc = () => listeners.window.keydown({ key: 'Escape', preventDefault() {}, stopPropagation() {} })
  const sseActive = { isContentEditable: true }
  const sseRoot = { contains: el => el === sseActive, querySelector: () => ({}) }
  const mountHint = () => {
    refs.length = 0
    const hint = render(errorHint().component, { sessionId: sseSid, inputActions: {} })
    refs[1].current = { parentElement: sseRoot, querySelector: () => null }
    const cleanup = hint.effects[0].fn()
    effectCleanups.push(cleanup)
    document.activeElement = sseActive
    return hint.tree
  }
  pushError({ error: 'AUTH_FAILED: provider echoed private request (tried private/secret)' })
  const legacy = mountHint()
  assert.match(flatText(legacy), /:PROVIDER_ERROR/)
  assert.doesNotMatch(legacy.props.title + flatText(legacy) +
    render(toggleReg.component, { sessionId: sseSid }).tree.children[0].props.title, /private|secret/)
  const sent = fetchLog.filter(f => f.url.endsWith('/dismiss')).length
  esc()
  assert.ok(!errorHint())
  assert.equal(fetchLog.filter(f => f.url.endsWith('/dismiss')).length, sent, 'no wildcard dismiss to old hosts')
  pushError({ error: 'TIMEOUT', errorId: 10, timeout: { ms: 6000, fast: true } })
  assert.match(mountHint().props.title, /:timeoutFast/)
  pushError({ error: 'TIMEOUT', errorId: 11, timeout: { ms: 1000, fast: false } })
  assert.match(mountHint().props.title, /:timeoutLimit/)
  pushError({ error: 'AUTH_FAILED', errorId: 13, errorModel: { provider: 'fixture', model: '/Users/private' } })
  assert.doesNotMatch(mountHint().props.title, /private/)
  esc()
  pushError({ error: 'AUTH_FAILED', errorId: 13 })
  assert.ok(!errorHint(), 'same error remains muted')
  pushError({ error: 'AUTH_FAILED', errorId: 14 })
  assert.ok(errorHint(), 'a new error with the same code is visible')
  for (const [index, error] of ['NO_SESSION_MODEL', 'CONFIG_READ_FAILED', 'STATS_READ_FAILED'].entries()) {
    pushError({ error, errorId: 15 + index })
    assert.ok(flatText(mountHint()).includes(':' + error))
  }

  // Push a suggestion directly through SSE
  createdStreams[0].emit('state', { data: JSON.stringify({ ok: true, ...state, status: 'ready', suggestion: { id: 201, text: 'SSE 推送建议' } }) })
  const sseGhost = slotRegistrations.find((r) => r.options.name === 'conversation.input.placeholder' && r.options.select({ sessionId: sseSid }))
  assert.ok(sseGhost, 'SSE state event immediately registers ghost placeholder')
  assert.equal(render(sseGhost.component, { matched: { sessionId: sseSid }, sessionId: sseSid, inputActions: {} }).tree.children[0], 'SSE 推送建议')

  // Recover a missed state frame without accepting a revoked suggestion.
  const ping = payload => createdStreams[0].emit('ping', { data: JSON.stringify({ ok: true, ...state, ...payload }) })
  ping({ status: 'idle', suggestion: null })
  assert.ok(!errorHint(), 'a full heartbeat can retract a missed dismissal')
  ping({ status: 'ready', suggestion: { id: 202, text: '来自心跳的建议' } })
  assert.ok(errorHint(), 'a full heartbeat can restore the current suggestion')
  ping({ status: 'idle', privateSession: true, suggestion: null })
  assert.ok(!errorHint(), 'privacy heartbeat removes the current suggestion')
  ping({ status: 'idle', privateSession: false })
  assert.equal(pollFallbackCount, 0)

  // SSE error closes stream and falls back to polling immediately
  createdStreams[0].emit('error', {})
  assert.equal(createdStreams[0].closed, true, 'SSE stream closed on error')
  await new Promise((resolve) => setTimeout(resolve, 25))
  assert.ok(pollFallbackCount >= 1, 'falls back to polling when SSE errors')
  stopSse()
  delete globalThis.EventSource
  fetchImpl = baseFetch
}

// ---- v0.8.1 P3-4: dynamic placeholders follow the placeholder declaration lifetime ----
{
  const baseFetch = fetchImpl
  const sid = 'redecl'
  fetchImpl = async (url, init = {}) => {
    const u = String(url)
    if (u.includes('/suggestion?sessionId=' + sid)) {
      fetchLog.push({ url: u, method: init.method || 'GET', body: init.body })
      return { ok: true, json: async () => ({ ok: true, ...state, status: 'ready', suggestion: { id: 99, text: '重注册后的灰字' } }) }
    }
    return baseFetch(url, init)
  }
  assert.equal(typeof placeholderDisposer, 'function', 'placeholder declaration lifecycle is active')
  const out = render(toggleReg.component, { sessionId: sid, inputActions: {} })
  for (const eff of out.effects) { const d = eff.fn(); if (typeof d === 'function') effectCleanups.push(d) }
  await new Promise((resolve) => setTimeout(resolve, 30))
  const findReg = () => slotRegistrations.find((r) => r.options.name === 'conversation.input.placeholder' && r.options.select({ sessionId: sid }))
  assert.ok(findReg(), 'suggestion registers a dynamic placeholder while the slot declaration is alive')
  placeholderDisposer()
  assert.ok(!findReg(), 'collapsing the placeholder declaration disposes the dynamic registration')
  placeholderDisposer = placeholderInject()
  assert.ok(findReg(), 'a still-needed session is registered again when the slot declaration returns (no new poll needed)')
  fetchImpl = baseFetch
}


// ---- toolbar status label + click pauses/resumes this session ----
{
  const sid = 'status-label-session'
  const baseFetchStatus = fetchImpl
  const pauseBodies = []
  fetchImpl = async (url, init = {}) => {
    if (String(url).endsWith('/pause')) {
      const b = JSON.parse(init.body)
      pauseBodies.push(b)
      const rev = ++state.settingsRevision
      const outState = { ...state, settingsRevision: rev, enabled: true }
      return { ok: true, json: async () => ({ ok: true, settingsReady: true, settingsEpoch: outState.settingsEpoch, settingsRevision: rev, enabled: true, predictOnOpen: outState.predictOnOpen, contextTurns: outState.contextTurns, memory: outState.memory, paused: b.paused }) }
    }
    return baseFetchStatus(url, init)
  }
  storage.set('dsh-composer-autocomplete:enabled', '0')
  listeners.window.storage?.({ key: 'dsh-composer-autocomplete:enabled' })
  state.enabled = false
  // Turn on via the toolbar button when off.
  let view = render(toggleReg.component, { sessionId: sid, inputActions: {} })
  const btn0 = view.tree.children.find(c => c && c.type === 'button')
  assert.equal(btn0, view.tree.children.filter(Boolean)[0], 'only one button rendered in toolbar')
  assert.ok(!view.tree.children.some(c => c && c.props?.className === 'dsh-ca-session-pause'), 'long pause text button removed')
  btn0.props.onClick()
  await new Promise(r => setTimeout(r, 20))
  view = render(toggleReg.component, { sessionId: sid, inputActions: {} })
  const btn1 = view.tree.children.find(c => c && c.type === 'button')
  assert.equal(btn1.props['data-status'], 'on')
  assert.ok(flatText(btn1).includes(':statusEnabled'), 'label shows statusEnabled')

  // Simulate host reporting paused for this session via SSE/poll payload.
  view = render(toggleReg.component, { sessionId: sid, inputActions: {} })
  const btnActive = view.tree.children.find(c => c && c.type === 'button')
  btnActive.props.onClick() // session pause (POST /pause)
  await new Promise(r => setTimeout(r, 20))
  assert.ok(pauseBodies.some(b => b.paused === true && b.sessionId === sid), 'clicking active button pauses this session')
  view = render(toggleReg.component, { sessionId: sid, inputActions: {} })
  const btnPaused = view.tree.children.find(c => c && c.type === 'button')
  assert.equal(btnPaused.props['data-status'], 'paused')
  assert.ok(flatText(btnPaused).includes(':statusPaused'), 'label shows statusPaused')
  btnPaused.props.onClick() // resume
  await new Promise(r => setTimeout(r, 20))
  view = render(toggleReg.component, { sessionId: sid, inputActions: {} })
  assert.equal(view.tree.children.find(c => c && c.type === 'button').props['data-status'], 'on')
  fetchImpl = baseFetchStatus
}

// ---- SSE backoff reconnect after stream error (fake timers, fast & deterministic) ----
{
  const origSetTimeout = globalThis.setTimeout
  const origClearTimeout = globalThis.clearTimeout
  const origNow = Date.now
  const origES = globalThis.EventSource
  const baseFetch = fetchImpl
  const sid = 'sse-backoff-session'
  const streams = []
  const fakeTimers = []
  let fakeNow = 1_000_000
  let polls = 0
  class RetryES {
    constructor(url) { this.url = url; this.closed = false; this.listeners = new Map(); streams.push(this) }
    addEventListener(type, fn) { this.listeners.set(type, fn) }
    emit(type, payload) { this.listeners.get(type)?.(payload) }
    close() { this.closed = true }
  }
  globalThis.EventSource = RetryES
  Date.now = () => fakeNow
  globalThis.setTimeout = (fn, ms) => { const t = { fn, ms, cleared: false }; fakeTimers.push(t); return t }
  globalThis.clearTimeout = (t) => { if (t && typeof t === 'object' && 'cleared' in t) t.cleared = true }
  state.enabled = true
  fetchImpl = async (url, init = {}) => {
    const u = String(url)
    if (u.includes('/suggestion?sessionId=' + sid)) {
      polls += 1
      return { ok: true, json: async () => ({ ok: true, ...state, status: 'idle', suggestion: null }) }
    }
    return baseFetch(url, init)
  }
  let stopEffect = () => {}
  try {
    // Make sure client-side enabled is true for this sid.
    const r0 = render(toggleReg.component, { sessionId: sid, inputActions: {} })
    const b0 = r0.tree.children.find(c => c && c.type === 'button')
    if (!b0.props['data-on']) { b0.props.onClick(); await new Promise(r => setImmediate(r)) }
    state.enabled = true
    const out = render(toggleReg.component, { sessionId: sid, inputActions: {} })
    stopEffect = out.effects[0].fn() || (() => {})
    assert.equal(streams.length, 1, 'initial SSE stream opened')
    const stateFrame = () => ({ data: JSON.stringify({ ok: true, ...state, status: 'idle', suggestion: null }) })

    streams[0].emit('state', stateFrame())
    streams[0].emit('error', {})
    assert.equal(streams[0].closed, true)
    // Let the fallback tick() fetch settle.
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve()
    const pendingTimer = () => fakeTimers.filter(t => !t.cleared && typeof t.fn === 'function' && t.fn.name === 'tick').at(-1)
    assert.ok(pendingTimer(), 'polling fallback scheduled after SSE drop')

    // Before backoff expires, waking only polls and does not open a new SSE stream.
    fakeNow += 2000
    const early = pendingTimer(); fakeTimers.splice(fakeTimers.indexOf(early), 1)
    await early.fn()
    assert.equal(streams.length, 1, 'does not reconnect SSE before backoff delay')

    // Once backoff expires, a timer wake reconnects SSE instead of polling.
    fakeNow += 4000
    const due = pendingTimer(); fakeTimers.splice(fakeTimers.indexOf(due), 1)
    await due.fn()
    assert.equal(streams.length, 2, 'SSE reconnects after backoff')
    assert.equal(streams[1].closed, false)

    // If the reconnected stream fails again, a longer backoff is applied and recovers on retry.
    streams[1].emit('error', {})
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve()
    fakeNow += 8000
    const due2 = pendingTimer(); fakeTimers.splice(fakeTimers.indexOf(due2), 1)
    await due2.fn()
    assert.equal(streams.length, 3, 'SSE reconnects again with increased backoff')
  } finally {
    stopEffect()
    globalThis.setTimeout = origSetTimeout
    globalThis.clearTimeout = origClearTimeout
    Date.now = origNow
    if (origES === undefined) delete globalThis.EventSource
    else globalThis.EventSource = origES
    fetchImpl = baseFetch
  }
}

// ---- online reference price: load from /prices, fill into editable drafts, save ----
{
  const baseFetch = fetchImpl
  const savedPosts = []
  fetchImpl = async (url, init = {}) => {
    const u = String(url)
    if (u.endsWith('/fx')) return { ok: true, json: async () => ({ ok: true, rate: 7.2 }) }
    if (u.includes('/prices/match')) {
      return { ok: true, json: async () => ({
        ok: true, source: 'openrouter', currency: 'USD', fetchedAt: 1700000000000, stale: false,
        keywords: ['local', 'qwen', 'mini'],
        candidates: [{ id: 'local/qwen-mini', name: 'Qwen Mini', prompt: 0.5, completion: 2, cacheRead: 0.1, score: 1 }],
      }) }
    }
    if (u.endsWith('/prices') || u.includes('/prices?')) {
      return { ok: true, json: async () => ({
        ok: true, source: 'openrouter', currency: 'USD', fetchedAt: 1700000000000, stale: false,
        models: [{ id: 'local/qwen-mini', name: 'Qwen Mini', prompt: 0.5, completion: 2, cacheRead: 0.1 }],
      }) }
    }
    if (u.endsWith('/models')) {
      return { ok: true, json: async () => ({ ok: true, models: [{ provider: 'local', id: 'qwen-mini', name: 'Qwen Mini' }] }) }
    }
    if (u.endsWith('/config')) {
      if (init?.method === 'POST') {
        savedPosts.push(JSON.parse(init.body))
        const cfg = { provider: 'local', model: 'qwen-mini', currency: '¥', ...Object.fromEntries(Object.entries(JSON.parse(init.body)).filter(([k]) => k !== 'baseRevision' && k !== 'baseEpoch')) }
        return { ok: true, json: async () => ({ ok: true, persisted: true, configRevision: 2, settingsEpoch: state.settingsEpoch, config: cfg }) }
      }
      return { ok: true, json: async () => ({ ok: true, configRevision: 1, settingsEpoch: state.settingsEpoch, config: { provider: 'local', model: 'qwen-mini', currency: '¥', redactSecrets: true, priceInputPerM: 0, priceOutputPerM: 0, priceCacheReadPerM: 0 } }) }
    }
    if (u.endsWith('/stats')) return { ok: true, json: async () => ({ ok: true, today: {}, totals: {} }) }
    return baseFetch(url, init)
  }
  try {
    const mountOut = render(settingsReg.component, {})
    const cleanup = mountOut.effects[0].fn()
    effectCleanups.push(cleanup)
    for (let i = 0; i < 4; i++) await new Promise(r => setTimeout(r, 15))
    const valueText = () => flatText(findNodes(render(settingsReg.component, {}).tree, n => n.props?.className?.includes('dsh-ca-ref-value'))[0])
    assert.ok(valueText().includes('$0.5'), 'reference input price displayed: ' + valueText())
    assert.ok(valueText().includes('$2'), 'reference output price displayed: ' + valueText())

    const modelButton = findNodes(render(settingsReg.component, {}).tree, n => n.props?.className?.includes('dsh-ca-ref-apply-model'))[0]
    modelButton.props.onClick()
    const selectedInput = findNodes(render(settingsReg.component, {}).tree, n => n.props?.className === 'dsh-ca-input dsh-ca-price-rateInput')[0]
    assert.equal(selectedInput.props.value, '3.6')
    const saveModel = findNodes(render(settingsReg.component, {}).tree, n => n.type === 'button' && flatText(n).includes(':pricingSave')).at(-1)
    await saveModel.props.onClick()
    assert.deepEqual(savedPosts.at(-1).modelRate.prices, [3.6, 14.4, 0.72])

    // Fill into general rate drafts in the active currency (¥ at fx=7.2: $0.5→3.6, $2→14.4),
    // without hijacking the global currency toggle, then save.
    const applyBtn = findNodes(render(settingsReg.component, {}).tree, n => n.props?.className?.includes('dsh-ca-ref-apply') && !n.props?.className?.includes('model'))[0]
    applyBtn.props.onClick()
    const fieldVal = key => findNodes(render(settingsReg.component, {}).tree, n => n.props?.className === 'dsh-ca-input dsh-ca-price-' + key)[0].props.value
    assert.equal(fieldVal('input'), '3.6')
    assert.equal(fieldVal('output'), '14.4')
    const activeCurrency = () => findNodes(render(settingsReg.component, {}).tree,
      n => n.type === 'button' && String(n.props?.className || '').includes('dsh-ca-currency-btn') && n.props['aria-checked'])[0]
    assert.equal(flatText(activeCurrency()), '¥', 'reference fill keeps the active currency selected')
    assert.match(flatText(render(settingsReg.component, {}).tree), /:pricingLabel · ¥\/[^ ]*:pricingUnit/, 'billing unit stays in the active currency')
    // User edits manually after filling — manual edit wins.
    findNodes(render(settingsReg.component, {}).tree, n => n.props?.className === 'dsh-ca-input dsh-ca-price-input')[0].props.onChange({ target: { value: '4.8' } })
    findNodes(render(settingsReg.component, {}).tree, n => n.props?.className?.includes('dsh-ca-pricing-save'))[0].props.onClick()
    await new Promise(r => setTimeout(r, 20))
    assert.equal(savedPosts.at(-1).priceInputPerM, 4.8, 'user manual edit overrides reference value')
    assert.equal(savedPosts.at(-1).priceOutputPerM, 14.4)

    // Currency stayed at ¥ so the minimal POST patch omits currency (no global currency switch).
    assert.equal(savedPosts.at(-1).currency, undefined)
  } finally {
    fetchImpl = baseFetch
  }
}

assert.ok(fetchLog.filter(f => f.url.includes('/suggestion?')).every(f => !f.url.includes('&')), 'polling cannot change preferences')
// cleanup timers/listeners
if (typeof placeholderDisposer === 'function') placeholderDisposer()
for (const d of [...effectCleanups, ...cleanups]) { try { d() } catch { /* ignore */ } }
console.log('client smoke tests passed ✔')
