// Real host routes with two independent client modules, synthetic editor and transport.
// No browser, filesystem data, network or model required.
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFileSync } from 'node:fs'
import { findNodes, flatText } from './helpers/tree.mjs'
import { Readable } from 'node:stream'
import vm from 'node:vm'
import { apply } from '../index.js'

const code = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const settle = () => new Promise(resolve => setImmediate(resolve))
const api = '/composer-autocomplete'
const routes = new Map()
const writes = []
let calls = 0
const priceCatalog = [
  { id: 'deepseek/deepseek-v4.1-flash', name: 'DeepSeek: DeepSeek V4.1 Flash', pricing: { prompt: '0.0000003', completion: '0.0000006', input_cache_read: '0.00000003' } },
  { id: 'deepseek/deepseek-v4.1', name: 'DeepSeek: DeepSeek V4.1', pricing: { prompt: '0.0000004', completion: '0.0000008' } },
  { id: 'openai/gpt-4o-mini', name: 'OpenAI: GPT-4o mini', pricing: { prompt: '0.00000015', completion: '0.0000006' } },
]
const priceServer = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' })
  res.end(JSON.stringify({ data: priceCatalog }))
})
await new Promise(resolve => priceServer.listen(0, '127.0.0.1', resolve))
priceServer.unref()
const priceSourceUrl = `http://127.0.0.1:${priceServer.address().port}/models`
const fxServer = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' })
  res.end(JSON.stringify({ result: 'success', base_code: 'USD', rates: { CNY: 7.5 }, time_last_update_unix: 1700000000 }))
})
await new Promise(resolve => fxServer.listen(0, '127.0.0.1', resolve))
fxServer.unref()
const fxSourceUrl = `http://127.0.0.1:${fxServer.address().port}/latest/USD`
function startHost() {
  return apply({
    logger: { info() {}, warn() {} },
    webServer: { register({ path, handler }) { routes.set(path, handler); return () => routes.delete(path) } },
    get(name) {
      if (name === 'sessionQuery') return {
        readSession: async sid => ({ session: { id: sid }, events: [
          { type: 'turn/start' },
          { type: 'user/message', data: { content: [{ type: 'text', text: '问' }], source: { kind: 'user' } } },
          { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '答' }] } } },
          { type: 'turn/end', data: { reason: { kind: 'completed' } } },
        ] }),
      }
    },
    llm: {
      async prepareCall() {
        return { async *stream() {
          yield { type: 'text-delta', index: 0, text: '测试建议' + (++calls) }
          yield { type: 'finish', reason: { kind: 'stop' } }
        } }
      },
    },
  }, { provider: 'fake', model: 'test', configFile: false, statsFile: false, priceCacheFile: false, priceSourceUrl, fxCacheFile: false, fxSourceUrl })
}
async function dispatch(url, init = {}) {
  const path = url.split('?')[0]
  const req = Readable.from(init.body ? [Buffer.from(init.body)] : [])
  Object.assign(req, { method: init.method || 'GET', url, headers: Object.fromEntries(new Headers(init.headers)) })
  if (path === api + '/state') writes.push(JSON.parse(init.body))
  if (path === api + '/suggestion') assert.match(url, /\?sessionId=[ab]$/)
  let data, status, headers
  await routes.get(path)(req, {
    writeHead(code, fields) { status = code; headers = new Headers(fields) },
    end(body) { if (body) data = JSON.parse(body) },
  })
  return { data, status, headers }
}
async function route(url, init) {
  const { data, status } = await dispatch(url, init)
  assert.equal(status, 200)
  return data
}

const storage = new Map([['dsh-composer-autocomplete:enabled', '1']])
const windows = new Set()
let now = 0
// Keep the virtual clock for Date.now(), while still allowing `new Date(ts)`
// used by the settings view to format reference-price fetch timestamps.
class MockDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])) }
  static now() { return now }
}
function openWindow(sid, source = code) {
  let mod, effects, subscriptions, stopPoll, nextPoll, hold, refresh, debounceTimer
  const cleanups = []
  const registrations = []
  const events = new Map()
  const drafts = []
  const errors = new Set()
  const retries = new Set()
  const reads = [], validated = []
  const posts = []
  const docEvents = new Map()
  const document = { activeElement: {}, addEventListener(k,f){docEvents.set(k,f)}, removeEventListener(k){docEvents.delete(k)} }
  const window = {
    __ModuleLoader__: { load(def) { mod = def.factory(() => react) } },
    addEventListener: (key, fn) => events.set(key, fn),
    removeEventListener: key => events.delete(key),
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem(key, value) {
        if (storage.get(key) === value) return
        storage.set(key, value)
        for (const other of windows) {
          if (events !== other) queueMicrotask(() => other.get('storage')?.({ key, newValue: value }))
        }
      },
    },
  }
  windows.add(events)
  const react = {
    createElement(type, props, ...children) { return { type, props: props || {}, children } },
    useEffect(fn) { effects.push(fn) },
    useRef: current => ({ current }),
    useSyncExternalStore(subscribe, get) { subscriptions.push({ subscribe, get }); return get() },
  }
  async function fetch(url, init) {
    const endpoint = url.split('?')[0].slice(api.length)
    if (!init?.method) reads.push(endpoint)
    if (init?.method === 'POST') posts.push({ endpoint, body: JSON.parse(init.body) })
    if (errors.has(endpoint)) return { ok: false, status: 503 }
    const { data, status, headers } = await dispatch(url, init)
    if (status === 304) {
      validated.push(endpoint)
      assert.equal(data, undefined)
    }
    if (hold?.endpoint === endpoint) {
      const pending = hold
      hold = null
      await pending.promise
    }
    return { ok: status === 200, status, headers, json: async () => data }
  }
  vm.runInNewContext(source, {
    window, document, fetch, AbortController, Date: MockDate, console,
    setTimeout(fn, ms) {
      if (ms === 500) retries.add(fn)
      if (ms === 350 || ms === 650 || ms === 2500) nextPoll = fn
      if (ms === 180) debounceTimer = fn
      return fn
    },
    clearTimeout(fn) { retries.delete(fn); if (nextPoll === fn) nextPoll = null; if (debounceTimer === fn) debounceTimer = null },
    setInterval(fn) { refresh = fn; return fn },
    clearInterval() { refresh = null },
  })
  function effect(fn) { const dispose = fn(); if (dispose) cleanups.push(dispose) }
  mod.apply({
    effect,
    locale: { register() {}, bind: () => key => key },
    slots: {
      inject(_key, fn) { effect(fn) },
      register(options, component) {
        const reg = { options, component }
        registrations.push(reg)
        return () => registrations.splice(registrations.indexOf(reg), 1)
      },
    },
  })
  const slot = name => registrations.find(r => r.options.name === name && (!r.options.select || r.options.select({ sessionId: sid })))
  const ghost = () => slot('conversation.input.placeholder')
  function render(reg) {
    effects = []
    subscriptions = []
    return reg.component({ sessionId: sid, inputActions: { setDraft: t => drafts.push(t) } })
  }
  const button = () => render(slot('conversation.input.left')).children.find(node => node?.type === 'button')
  function settingsNodes(predicate) {
    return findNodes(render(slot('settings.section')), node => Boolean(node?.props && predicate(node))).map(node => node.props)
  }
  const control = (role, index) => settingsNodes(n => n.props.role === role)[index]
  const select = name => settingsNodes(n => n.type === 'select' && String(n.props.className || '').split(/\s+/).includes(name))[0]
  const byClass = part => settingsNodes(n => String(n.props.className || '').split(/\s+/).includes(part))[0]
  const candidates = () => settingsNodes(n => n.type === 'button' && String(n.props.className || '').includes('dsh-ca-ref-candidate'))
  const text = (className) => {
    const matches = findNodes(render(slot('settings.section')),
      node => String(node?.props?.className || '').split(/\s+/).includes(className))
    return matches.length ? flatText(matches[0].children) : ''
  }
  return {
    button, control, select, byClass, candidates, text, drafts, errors, ghost,
    hide(value){document.hidden=value;docEvents.get("visibilitychange")?.()},
    posts,
    field(key) { return settingsNodes(n => n.props.className === 'dsh-ca-input dsh-ca-price-' + key)[0] },
    action(label) { return settingsNodes(n => n.type === 'button' && n.children.includes(label))[0] },
    hasText(label) { return settingsNodes(n => n.children.includes(label)).length > 0 },
    runRetries() { for (const retry of [...retries]) { retries.delete(retry); retry() } },
    debounce() { assert.ok(debounceTimer, 'pending debounced reference search'); const fn = debounceTimer; debounceTimer = null; return fn() },
    hasDebounce() { return Boolean(debounceTimer) },
    mount() { stopPoll?.(); button(); stopPoll = effects[0]() },
    poll() { assert.ok(nextPoll); const tick = nextPoll; nextPoll = null; return tick() },
    pause(endpoint) {
      let resume
      const promise = new Promise(resolve => { resume = resolve })
      hold = { endpoint, promise }
      return resume
    },
    key(key) {
      if (ghost()) {
        const tree = render(ghost())
        tree.props.ref.current = { parentElement: { contains: () => true, querySelector: () => ({}) } }
        effects[0]()
      }
      let intercepted = false
      events.get('keydown')({ key, preventDefault() { intercepted = true }, stopPropagation() {} })
      return intercepted
    },
    stats() {
      render(slot('settings.section'))
      const { subscribe, get } = subscriptions.at(-1)
      const changes = []
      let last = get()
      cleanups.push(subscribe(() => {
        if (!Object.is(last, get())) { last = get(); changes.push(last) }
      }))
      effect(effects[0])
      let configChanges = 0
      const configSub = subscriptions.at(-2)
      cleanups.push(configSub.subscribe(() => { configChanges++ }))
      return { changes, reads, validated, configChanges: () => configChanges, config: () => configSub.get(), active: () => Boolean(refresh), refresh: () => refresh() }
    },
    close() {
      stopPoll?.()
      for (const dispose of cleanups.reverse()) dispose()
      assert.equal(events.size, 0)
      windows.delete(events)
    },
  }
}

let stopHost = startHost()
const a = openWindow('a')
await settle()
const b = openWindow('b')
await settle()
a.mount()
b.mount()
await settle()
for (let i = 0; i < 4; i++) { await a.poll(); await b.poll() }
assert.equal(calls, 2)
assert.equal(writes.length, 2)
assert.ok(writes.every(w => w.init))
assert.ok(a.ghost() && b.ghost())

// A response captured before Esc cannot re-register the suggestion.
const resume = a.pause('/suggestion')
const pending = a.poll()
await settle()
assert.equal(a.key('Escape'), true)
resume()
await pending
assert.equal(a.ghost(), undefined)
assert.equal(a.key('Tab'), false)
assert.equal(a.drafts.length, 0)

// A failed poll clears the suggestion. A suspended renderer also checks its age on Tab.
b.errors.add('/suggestion')
await b.poll()
assert.equal(b.ghost(), undefined)
assert.equal(b.key('Tab'), false)
b.errors.clear()
await b.poll()
assert.ok(b.ghost())
now += 5100
assert.equal(b.key('Tab'), false)
assert.equal(b.drafts.length, 0)
await b.poll()
assert.equal(b.key('Tab'), true)
assert.equal(b.drafts.length, 1)
await settle()

// One edit per field, no feedback writes and no repeated predictions on alternate polls.
a.control('radio', 4).onClick()
a.control('switch', 3).onClick()
await settle()
assert.equal(b.control('radio', 4)['aria-checked'], true)
assert.equal(b.control('switch', 3)['aria-checked'], false)
for (let i = 0; i < 4; i++) { await a.poll(); await b.poll() }
assert.equal(calls, 4)
assert.deepEqual(writes.slice(2), [{ contextTurns: 5 }, { memory: false }])

// An older GET and an older POST response cannot re-enable a switch turned off elsewhere.
const releaseRead = b.pause('/suggestion')
const oldRead = b.poll()
await settle()
const releaseWrite = b.pause('/state')
b.control('switch', 2).onClick()
await settle()
a.control('switch', 0).onClick()
await settle()
releaseRead()
releaseWrite()
await oldRead
await settle()
assert.equal(b.button().props['aria-pressed'], false)
assert.equal((await route(api + '/status')).enabled, false)
assert.equal(writes.length, 6)
assert.ok(!a.ghost() && !b.ghost())
a.mount()
b.mount()

// Serial writes keep the most recent click, and a restarted host is initialized once.
a.control('switch', 0).onClick()
a.control('switch', 0).onClick()
a.control('switch', 0).onClick()
await settle()
assert.equal((await route(api + '/status')).enabled, true)
assert.equal(b.button().props['aria-pressed'], true)
stopHost()
stopHost = startHost()
a.mount()
await settle()
const restarted = await route(api + '/status')
assert.equal(restarted.settingsReady, true)
assert.equal(restarted.contextTurns, 5)
assert.equal(restarted.memory, false)
assert.equal(restarted.predictOnOpen, false)
assert.equal(writes.at(-1).init, true)

// The error itself must invalidate React's snapshot, even with no prior data.
a.errors.add('/stats')
const stats = a.stats()
await settle()
assert.equal(stats.changes.at(-1).error, 'statsRequestError')
a.errors.clear()
stats.refresh()
await settle()
const healthy = stats.changes.at(-1)
assert.ok(healthy.data.today)
assert.equal(healthy.error, '')
// Wait for initial mount-time loopback fetches (/fx, /prices/match, /models)
// to finish before verifying that an unchanged refresh emits no config updates.
for (let i = 0; i < 200; i++) {
  const cfg = stats.config()
  if (cfg.loaded && !cfg.modelsLoading && !cfg.fxLoading && !cfg.refSearching && cfg.fxFetchedAt > 0 && cfg.refFetchedAt > 0) break
  await new Promise(resolve => setTimeout(resolve, 10))
}
const before = stats.configChanges()
stats.validated.length = 0
stats.refresh()
await settle()
assert.equal(stats.changes.at(-1), healthy, 'unchanged nested stats keep their snapshot')
assert.equal(stats.configChanges(), before, 'unchanged config does not notify')
assert.deepEqual(stats.validated.sort(), ['/config', '/stats'], 'both unchanged views use bodyless responses')
a.hide(true)
assert.equal(stats.active(), false)
stats.reads.length = 0
a.hide(false)
await settle()
assert.equal(stats.active(), true)
assert.deepEqual(stats.reads.filter(x => ['/stats', '/config'].includes(x)), ['/stats', '/config'])
assert.equal(stats.changes.at(-1), healthy)
a.errors.add('/stats')
stats.refresh()
await settle()
assert.equal(stats.changes.at(-1).data, healthy.data)
assert.equal(stats.changes.at(-1).error, 'statsRequestError')
a.errors.clear()
stats.validated.length = 0
stats.refresh()
await settle()
assert.equal(stats.changes.at(-1).error, '')
assert.ok(!stats.validated.includes('/stats'), 'retry after failure reads a complete snapshot')
a.close()
assert.equal(stats.active(), false)
b.close()
stopHost()
// Run both build policies against identical synthetic pre-upgrade preferences.
// Each case starts with a fresh Host and two clients sharing localStorage.
const key = 'dsh-composer-autocomplete:prefs'
const enabledKey = 'dsh-composer-autocomplete:enabled'

// A failed off click stays local and visible while a different field succeeds.
// Retrying sends only the unconfirmed field, unless a newer click replaced it.
{
  storage.clear()
  storage.set(enabledKey, '1')
  stopHost = startHost()
  const left = openWindow('a')
  const right = openWindow('b')
  await settle()
  left.mount()
  await settle()
  await left.poll()
  assert.ok(left.ghost())
  left.errors.add('/state')
  left.control('switch', 0).onClick()
  assert.ok(!left.ghost())
  assert.match(left.button().props.title, /disablePending/)
  left.errors.clear()
  left.control('switch', 3).onClick()
  await settle()
  const partial = await route(api + '/status')
  assert.equal(partial.enabled, true)
  assert.equal(partial.memory, false)
  assert.equal(left.button().props['aria-pressed'], false)
  assert.match(left.button().props.title, /disablePending/)
  assert.ok(left.action('syncError'))
  left.runRetries()
  await settle()
  const confirmed = await route(api + '/status')
  assert.equal(confirmed.enabled, false)
  assert.equal(confirmed.memory, false)
  assert.deepEqual(left.posts.at(-1).body, { enabled: false })
  assert.equal(left.action('syncError'), undefined)
  assert.doesNotMatch(left.button().props.title, /disablePending/)
  assert.equal(right.button().props['aria-pressed'], false)

  left.control('switch', 0).onClick()
  await settle()
  left.errors.add('/state')
  left.control('switch', 0).onClick()
  left.control('switch', 2).onClick()
  await settle()
  left.runRetries()
  await settle()
  assert.ok(left.action('syncError'))
  left.errors.clear()
  left.action('syncError').onClick()
  await settle()
  assert.deepEqual(left.posts.slice(-2).map(p => p.body), [{ enabled: false }, { predictOnOpen: false }])
  assert.equal((await route(api + '/status')).enabled, false)
  assert.equal((await route(api + '/status')).predictOnOpen, false)
  assert.equal(left.action('syncError'), undefined)

  right.control('switch', 0).onClick()
  await settle()
  left.errors.add('/state')
  left.control('switch', 0).onClick()
  await settle()
  left.errors.clear()
  right.control('switch', 0).onClick()
  await settle()
  const count = left.posts.length
  left.runRetries()
  await settle()
  assert.equal(left.posts.length, count, 'another window explicitly re-enabled before retry')
  assert.equal(left.action('syncError'), undefined)
  assert.equal(left.button().props['aria-pressed'], true)
  assert.equal((await route(api + '/status')).enabled, true)
  left.close()
  right.close()
  stopHost()
}

// Split edits from two open forms merge without resetting limits or prices.
// A stale edit to the same field needs a second explicit save.
{
  storage.clear()
  storage.set(enabledKey, '1')
  stopHost = startHost()
  const left = openWindow('a')
  const right = openWindow('b')
  const syncLeft = left.stats()
  const syncRight = right.stats()
  const edit = (view, key, value) => view.field(key).onChange({ target: { value: String(value) } })
  const save = async (view, label = 'saveLimits') => { view.action(label).onClick(); await settle() }
  const lastConfigPost = view => view.posts.filter(p => p.endpoint === '/config').at(-1).body
  await settle()
  const start = await route(api + '/config')
  edit(left, 'dailyCalls', 20)
  edit(left, 'dailyBudget', 1)
  await save(left)
  edit(right, 'timeoutMs', 5000)
  await save(right)
  assert.deepEqual(lastConfigPost(right), { timeoutMs: 5000, baseRevision: 0, baseEpoch: start.settingsEpoch })
  const merged = await route(api + '/config')
  assert.equal(merged.config.dailyCalls, 20)
  assert.equal(merged.config.dailyBudget, 1)
  assert.equal(merged.config.timeoutMs, 5000)
  assert.equal(right.field('dailyCalls').value, '20')
  assert.equal(right.field('dailyBudget').value, '1')
  syncLeft.refresh()
  await settle()
  assert.equal(left.field('timeoutMs').value, '5000')

  edit(right, 'input', 3)
  edit(right, 'dailyCalls', 40)
  edit(left, 'output', 8)
  edit(left, 'dailyCalls', 10)
  await save(left, 'pricingSave')
  await save(left)
  syncRight.refresh()
  await settle()
  assert.equal(right.field('output').value, '8')
  assert.equal(right.field('input').value, '3')
  assert.equal(right.field('dailyCalls').value, '40')
  await save(right, 'pricingSave')
  const { baseEpoch, baseRevision, ...prices } = lastConfigPost(right)
  assert.deepEqual(prices, { priceInputPerM: 3 })
  assert.equal((await route(api + '/config')).config.priceOutputPerM, 8)
  await save(right)
  assert.equal((await route(api + '/config')).config.dailyCalls, 10)
  assert.equal(right.field('dailyCalls').value, '40')
  assert.ok(right.hasText('CONFIG_CONFLICT'))
  await save(right)
  assert.equal((await route(api + '/config')).config.dailyCalls, 40)
  assert.ok(!right.hasText('CONFIG_CONFLICT'))

  // A GET started before a successful save must not roll it back on return.
  const release = right.pause('/config')
  syncRight.refresh()
  await settle()
  edit(right, 'timeoutMs', 6000)
  await save(right)
  release()
  await settle()
  assert.equal(right.field('timeoutMs').value, '6000')
  left.close()
  right.close()
  stopHost()
}

// Reasoning effort is persisted as a runtime setting and immediately saved.
{
  storage.clear()
  storage.set(enabledKey, '1')
  stopHost = startHost()
  const view = openWindow('a')
  view.stats()
  for (let i = 0; i < 20 && view.select('dsh-ca-effort-select').disabled; i++) await settle()
  const select = view.select('dsh-ca-effort-select')
  assert.equal(select.disabled, false)
  assert.equal(select['aria-label'], 'reasoningEffortLabel')
  assert.equal(select.value, 'auto')
  assert.match(code, /REASONING_EFFORTS = \['auto', 'none', 'low', 'medium', 'high'\]/)
  assert.deepEqual((await route(api + '/config')).reasoningEfforts, ['auto', 'none', 'low', 'medium', 'high'])
  select.onChange({ target: { value: 'high' } })
  await settle()
  const post = view.posts.filter(p => p.endpoint === '/config').at(-1).body
  assert.equal(post.reasoningEffort, 'high')
  assert.equal((await route(api + '/config')).config.reasoningEffort, 'high')
  assert.equal((await route(api + '/status')).config.reasoningEffort, 'high')
  view.select('dsh-ca-effort-select').onChange({ target: { value: 'low' } })
  await settle()
  assert.equal((await route(api + '/config')).config.reasoningEffort, 'low')
  view.close()
  stopHost()
}

// Online reference prices: free-text fuzzy search, candidate picking and manual fallback.
{
  storage.clear()
  storage.set(enabledKey, '1')
  stopHost = startHost()
  const view = openWindow('a')
  view.stats()
  const waitFor = async (predicate) => {
    for (let i = 0; i < 150; i++) {
      if (predicate()) return true
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    return false
  }
  // The configured route (fake/test) has no public price: manual fallback text.
  assert.ok(await waitFor(() => view.text('dsh-ca-ref-value').includes('refPriceNoMatch')), 'no-match hint shown: ' + view.text('dsh-ca-ref-value'))
  assert.equal(view.byClass('dsh-ca-ref-query').value, 'fake/test')
  // Free-text query with routing/date noise finds fuzzy candidates.
  view.byClass('dsh-ca-ref-query').onChange({ target: { value: 'auto DeepSeek-V4.1 flash 1214' } })
  assert.equal(view.candidates().length, 0, 'typing is debounced before issuing the search')
  assert.equal(view.hasDebounce(), true)
  view.debounce()
  assert.ok(await waitFor(() => view.candidates().length >= 2), 'fuzzy candidates rendered')
  const cands = view.candidates()
  assert.equal(cands[0]['aria-checked'], true)
  const firstText = view.text('dsh-ca-ref-value')
  assert.ok(firstText.includes('deepseek/deepseek-v4.1-flash'), firstText)
  assert.ok(firstText.includes('$0.3') && firstText.includes('$0.6'), firstText)
  // Pick the second candidate explicitly.
  cands[1].onClick()
  assert.ok(view.text('dsh-ca-ref-value').includes('deepseek/deepseek-v4.1'))
  assert.ok(view.text('dsh-ca-ref-value').includes('$0.4'))
  // Apply the selected candidate into the editable general price drafts in the active currency (¥ at fx=7.5: 0.4*7.5=3, 0.8*7.5=6).
  view.byClass('dsh-ca-ref-apply').onClick()
  assert.equal(view.field('input').value, '3')
  assert.equal(view.field('output').value, '6')
  assert.equal(view.action('¥')['aria-checked'], true)
  assert.equal(view.action('$')['aria-checked'], false)
  // Switching to dollar converts the drafts at the live rate from /fx (3/7.5=0.4, 6/7.5=0.8).
  view.action('$').onClick()
  assert.ok(await waitFor(() => view.field('input').value === '0.4' && view.field('output').value === '0.8'), 'dollar conversion applied')
  assert.equal(view.action('$')['aria-checked'], true)
  assert.match(view.text('dsh-ca-fx-info'), /fxRateLabel: 1 USD = 7\.5 CNY/)
  view.action('¥').onClick()
  assert.ok(await waitFor(() => view.field('input').value === '3' && view.field('output').value === '6'), 'yuan conversion restored')
  assert.equal(view.action('¥')['aria-checked'], true)
  // No match keeps the price inputs editable and explains manual entry.
  view.byClass('dsh-ca-ref-query').onChange({ target: { value: 'zzz-no-such-model' } })
  view.debounce()
  assert.ok(await waitFor(() => view.text('dsh-ca-ref-value').includes('refPriceNoMatch')), 'manual hint after no match')
  assert.equal(view.candidates().length, 0)
  assert.equal(view.field('input').value, '3')
  // Enter searches immediately and cancels the pending debounce timer.
  view.byClass('dsh-ca-ref-query').onChange({ target: { value: 'auto DeepSeek-V4.1 flash 1214' } })
  assert.equal(view.hasDebounce(), true)
  view.byClass('dsh-ca-ref-query').onKeyDown({ key: 'Enter', preventDefault() {} })
  assert.equal(view.hasDebounce(), false, 'Enter cancels the pending debounce')
  assert.ok(await waitFor(() => view.candidates().length >= 2), 'Enter searches immediately')
  view.close()
  stopHost()
}

const policy = /const MIGRATE_LEGACY_CONTEXT = (?:false|true)/
assert.match(code, policy)
for (const migrate of [false, true]) {
  const source = code.replace(policy, 'const MIGRATE_LEGACY_CONTEXT = ' + migrate)
  const legacy = { escDismiss: false, openSession: false, contextTurns: 1, memory: false }
  storage.set(key, JSON.stringify(legacy))
  storage.set(enabledKey, migrate ? '0' : '1')
  stopHost = startHost()
  const left = openWindow('a', source)
  const right = openWindow('b', source)
  await settle()
  const expected = migrate ? { ...legacy, contextTurns: 3, memory: true, contextVersion: 1 } : legacy
  assert.deepEqual(JSON.parse(storage.get(key)), expected)
  const status = await route(api + '/status')
  assert.equal(status.enabled, !migrate)
  assert.equal(status.predictOnOpen, false)
  assert.equal(status.contextTurns, expected.contextTurns)
  assert.equal(status.memory, expected.memory)
  for (const view of [left, right]) {
    assert.equal(view.control('switch', 1)['aria-checked'], false)
    assert.equal(view.control('radio', expected.contextTurns - 1)['aria-checked'], true)
    assert.equal(view.control('switch', 3)['aria-checked'], expected.memory)
  }
  left.control('radio', 3).onClick()
  left.control('switch', 3).onClick()
  await settle()
  assert.equal(right.control('radio', 3)['aria-checked'], true)
  assert.equal(right.control('switch', 3)['aria-checked'], !expected.memory)
  left.close()
  right.close()
  stopHost()

  // A later launch must keep the choices made after upgrade, even in the
  // migration-enabled build. Restarting the host prevents cached state masking a bug.
  stopHost = startHost()
  const reopened = openWindow('a', source)
  await settle()
  assert.equal(reopened.control('radio', 3)['aria-checked'], true)
  assert.equal(reopened.control('switch', 3)['aria-checked'], !expected.memory)
  assert.deepEqual(JSON.parse(storage.get(key)), { ...legacy, contextTurns: 4, memory: !expected.memory, contextVersion: 1 })
  assert.equal(storage.get(enabledKey), migrate ? '0' : '1')
  reopened.close()
  stopHost()
}
console.log('client sync and preference migration tests passed ✔')

{
  storage.clear()
  storage.set(enabledKey, '1')
  stopHost = startHost()
  const a = openWindow('a')
  await settle()
  const b = openWindow('a')
  await settle()
  a.mount(); b.mount()
  await settle()
  await a.poll(); await b.poll()
  assert(a.ghost() && b.ghost())
  const release=a.pause('/suggestion')
  const old=a.poll()
  await settle()
  a.hide(true)
  assert(b.key('Escape'))
  await settle()
  const cleared=(await route(api+'/suggestion?sessionId=a')).suggestion===null
  a.hide(false)
  await settle()
  const fresh=Boolean(a.ghost())
  release()
  await old
  const stale=Boolean(a.ghost()), tab=a.key('Tab')
  await settle()
  assert(cleared && !fresh && !stale && !tab)
  a.close()
  b.close()
  stopHost()
}
