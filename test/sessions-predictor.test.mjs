import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createSessionManager } from '../src/sessions.js'
import { apply } from '../index.js'

function makeHost(llm, extraCfg = {}) {
  const routes = new Map()
  const handlers = new Map()
  const ctx = {
    webServer: { register({ path: p, handler }) { routes.set(p, handler); return () => routes.delete(p) } },
    logger: { info() {}, warn() {}, debug() {} },
    on(n, f) { handlers.set(n, f); return () => handlers.delete(n) },
    llm,
  }
  const dispose = apply(ctx, { configFile: false, statsFile: false, ...extraCfg })
  async function call(route, { body, method = body !== undefined ? 'POST' : 'GET' } = {}) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))])
    req.method = method
    req.url = route
    req.headers = { host: '127.0.0.1:1234', ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }
    const res = { code: 0, writeHead(c) { this.code = c }, end(text) { this.text = text } }
    await routes.get(route.split('?')[0])(req, res)
    return { code: res.code, json: res.text ? JSON.parse(res.text) : null }
  }
  return { handlers, call, dispose }
}

test('stateOf evicts oldest inactive non-SSE session and cleans up stale paused/privacyRevisions', () => {
  const activeSse = new Set(['s-0'])
  const manager = createSessionManager({
    ctx: {},
    privacy: { isPrivate: (sid) => sid === 's-priv', excludesHistory: () => false, persistent: true, readError: null },
    preferences: { feedback() {}, observe() {} },
    statsStore: { epoch: 1, mark() {}, recordChoice() {}, recordDropped() {} },
    eventHub: { has: (sid) => activeSse.has(sid), emitSession() {} },
    presenceTtlMs: 15000, maxStoredExchanges: 40, memoryChars: 600, memoryRounds: 6,
    getEnabled: () => true, getPredictOnOpen: () => true, getContextTurns: () => 3,
    getMemoryEnabled: () => true, isDisposed: () => false, getSettings: () => ({}),
    getLearningEpoch: () => 1, learningEnabled: () => false, variantKeyFor: () => 'v',
    getPredictor: () => ({ maybeGenerate() {} }), warn() {},
  })

  for (let i = 0; i < 255; i += 1) {
    const sid = 's-' + i
    const st = manager.stateOf(sid)
    st.lastEventAt = i === 1 ? 10 : 1000 + i
    manager.pausedSessions.add(sid)
    manager.privacyRevisions.set(sid, i)
  }
  // Add one private session with oldest timestamp
  const p = manager.stateOf('s-priv')
  p.lastEventAt = 5
  manager.privacyRevisions.set('s-priv', 99)

  // Trigger eviction: s-priv has lowest timestamp and no SSE, so it is evicted from states,
  // while its privacyRevisions entry MUST be retained because it is still private.
  const sNew1 = manager.stateOf('s-new-1')
  sNew1.lastEventAt = 9999
  manager.pausedSessions.add('s-new-1')
  assert.equal(manager.states.has('s-priv'), false)
  assert.equal(manager.privacyRevisions.get('s-priv'), 99)

  // Next eviction must pick s-1 (oldest non-SSE, lastEventAt=10), NOT s-0 (SSE subscriber).
  manager.stateOf('s-new-2')
  assert.equal(manager.states.has('s-0'), true, 'active SSE session is preserved')
  assert.equal(manager.states.has('s-1'), false, 'oldest inactive session is evicted')
  assert.equal(manager.pausedSessions.has('s-1'), true, 'pausedSessions preserved across state eviction')
  assert.equal(manager.privacyRevisions.has('s-1'), false, 'non-private privacyRevisions cleaned on eviction')
})

test('stateOf enforces 256 cap even when all slots are generating', () => {
  const manager = createSessionManager({
    ctx: {},
    privacy: { isPrivate: () => false, excludesHistory: () => false, persistent: true, readError: null },
    preferences: { feedback() {}, observe() {} },
    statsStore: { epoch: 1, mark() {}, recordChoice() {}, recordDropped() {} },
    eventHub: { has: () => true, emitSession() {} },
    presenceTtlMs: 15000, maxStoredExchanges: 40, memoryChars: 600, memoryRounds: 6,
    getEnabled: () => true, getPredictOnOpen: () => true, getContextTurns: () => 3,
    getMemoryEnabled: () => true, isDisposed: () => false, getSettings: () => ({}),
    getLearningEpoch: () => 1, learningEnabled: () => false, variantKeyFor: () => 'v',
    getPredictor: () => ({ maybeGenerate() {} }), warn() {},
  })
  let aborted = 0
  for (let i = 0; i < 256; i += 1) {
    const st = manager.stateOf('g-' + i)
    st.status = 'generating'
    st.lastEventAt = i === 7 ? 1 : 1000 + i
    st.abort = { abort() { aborted += 1 } }
  }
  manager.stateOf('g-overflow')
  assert.equal(manager.states.size, 256)
  assert.equal(manager.states.has('g-7'), false)
  assert.equal(aborted, 1)
})

test('keyFor caches SHA-256 hash and invalidates on exchange or setting changes', () => {
  let turns = 3
  let memory = true
  const manager = createSessionManager({
    ctx: {},
    privacy: { isPrivate: () => false, excludesHistory: () => false, persistent: true, readError: null },
    preferences: { feedback() {}, observe() {} },
    statsStore: { epoch: 1, mark() {}, recordChoice() {}, recordDropped() {} },
    eventHub: { has: () => false, emitSession() {} },
    presenceTtlMs: 15000, maxStoredExchanges: 40, memoryChars: 600, memoryRounds: 6,
    getEnabled: () => true, getPredictOnOpen: () => true, getContextTurns: () => turns,
    getMemoryEnabled: () => memory, isDisposed: () => false, getSettings: () => ({}),
    getLearningEpoch: () => 1, learningEnabled: () => false, variantKeyFor: () => 'v',
    getPredictor: () => ({ maybeGenerate() {} }), warn() {},
  })

  const st = manager.stateOf('cache-s1')
  st.exchanges = [{ user: '你好', assistant: '你好呀', provenance: 'typed' }]
  const h1 = manager.keyFor(st)
  const ref = st._keyCache
  const h2 = manager.keyFor(st)
  assert.equal(h1, h2)
  assert.equal(st._keyCache, ref, 'reuses cached key object when unchanged')

  turns = 2
  const h3 = manager.keyFor(st)
  assert.notEqual(h3, h1, 'invalidates when contextTurns changes')

  memory = false
  const h4 = manager.keyFor(st)
  assert.notEqual(h4, h3, 'invalidates when memory toggle changes')

  st.exchanges.push({ user: '继续', assistant: '好的', provenance: 'typed' })
  st.epoch += 1
  const h5 = manager.keyFor(st)
  assert.notEqual(h5, h4, 'invalidates when exchanges update')
})

test('testPrediction skips private session models and coalesces concurrent identical probes', async t => {
  let prepareCalls = 0
  let release
  const gate = new Promise(resolve => { release = resolve })
  const host = makeHost({
    async prepareCall(config) {
      prepareCalls += 1
      await gate
      return { config, async *stream() {
        yield { type: 'text-delta', text: '继续' }
        yield { type: 'finish', reason: { kind: 'stop' } }
      } }
    },
  }, { provider: 'auto', model: 'auto', fallback: 'strict' })
  t.after(host.dispose)

  // Private session sets a model; auto probe MUST NOT leak or reuse it.
  const state = (await host.call('/composer-autocomplete/state', { body: { enabled: true } })).json
  await host.call('/composer-autocomplete/privacy', { body: { sessionId: 'priv', privateSession: true, epoch: state.settingsEpoch } })
  host.handlers.get('session/event')({ id: 'priv' }, { type: 'model/selection', data: { provider: 'secret-prov', model: 'secret-model' } })
  const noModel = await host.call('/composer-autocomplete/test', { body: {} })
  assert.equal(noModel.json.ok, false)
  assert.equal(noModel.json.error, 'NO_SESSION_MODEL')
  assert.equal(prepareCalls, 0)

  // Public session provides a model; concurrent identical probes coalesce into 1 call.
  host.handlers.get('session/event')({ id: 'pub' }, { type: 'model/selection', data: { provider: 'pub-prov', model: 'pub-model' } })
  const p1 = host.call('/composer-autocomplete/test', { body: {} })
  const p2 = host.call('/composer-autocomplete/test', { body: {} })
  await new Promise(r => setImmediate(r))
  release()
  const [r1, r2] = await Promise.all([p1, p2])
  assert.equal(r1.json.ok, true)
  assert.equal(r2.json.ok, true)
  assert.equal(r1.json.resolved.provider, 'pub-prov')
  assert.equal(prepareCalls, 1, 'concurrent identical test probes coalesce into one call')
})

test('catalog timeout after primary AUTH_FAILED preserves primary error and skips same-provider fallback', async t => {
  const calls = []
  const host = makeHost({
    listProviders: async () => [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }],
    listModels: (id) => id === 'p1'
      ? new Promise(() => {}) // hangs
      : Promise.resolve([{ id: 'p2-chat', name: 'P2 Chat', provider: 'p2' }]),
    async prepareCall(config) {
      calls.push(config.provider + '/' + config.model)
      if (config.provider === 'p1') {
        throw Object.assign(new Error('bad key'), { code: 'AUTH_FAILED' })
      }
      return { config, async *stream() {
        yield { type: 'text-delta', text: 'ok' }
        yield { type: 'finish', reason: { kind: 'stop' } }
      } }
    },
  }, { provider: 'p1', model: 'p1-main', fallback: 'any', timeoutMs: 200 })
  t.after(host.dispose)

  await host.call('/composer-autocomplete/state', { body: { enabled: true, predictOnOpen: true } })
  await host.call('/composer-autocomplete/suggestion?sessionId=fb1')
  const emit = (type, data) => host.handlers.get('session/event')({ id: 'fb1' }, { type, data })
  emit('turn/start', { turn: 1 })
  emit('user/message', { source: { kind: 'user' }, content: [{ type: 'text', text: '你好' }] })
  emit('assistant/message', { message: { content: [{ type: 'text', text: '你好呀' }] } })
  emit('turn/end', { turn: 1, reason: { kind: 'completed' } })

  let last = null
  for (let i = 0; i < 100; i += 1) {
    last = (await host.call('/composer-autocomplete/suggestion?sessionId=fb1')).json
    if (last.status === 'error' || last.status === 'ready') break
    await new Promise(r => setTimeout(r, 15))
  }
  assert.equal(last.status, 'error')
  assert.equal(last.error, 'AUTH_FAILED')
  assert.deepEqual(last.errorModel, { provider: 'p1', model: 'p1-main' })
  assert.deepEqual(calls, ['p1/p1-main'])

  // Same-provider second candidate is skipped after AUTH_FAILED.
  const calls2 = []
  const host2 = makeHost({
    listProviders: async () => [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }],
    listModels: async (id) => id === 'p1'
      ? [{ id: 'p1-backup', name: 'P1 Backup', provider: 'p1' }]
      : [{ id: 'p2-chat', name: 'P2 Chat', provider: 'p2' }],
    async prepareCall(config) {
      calls2.push(config.provider + '/' + config.model)
      if (config.provider === 'p1') throw Object.assign(new Error('bad key'), { code: 'AUTH_FAILED' })
      return { config, async *stream() {
        yield { type: 'text-delta', text: '跨服务商成功' }
        yield { type: 'finish', reason: { kind: 'stop' } }
      } }
    },
  }, { provider: 'p1', model: 'p1-main', fallback: 'any', timeoutMs: 2000 })
  t.after(host2.dispose)
  await host2.call('/composer-autocomplete/state', { body: { enabled: true, predictOnOpen: true } })
  await host2.call('/composer-autocomplete/suggestion?sessionId=fb2')
  const emit2 = (type, data) => host2.handlers.get('session/event')({ id: 'fb2' }, { type, data })
  emit2('turn/start', { turn: 1 })
  emit2('user/message', { source: { kind: 'user' }, content: [{ type: 'text', text: '你好' }] })
  emit2('assistant/message', { message: { content: [{ type: 'text', text: '你好呀' }] } })
  emit2('turn/end', { turn: 1, reason: { kind: 'completed' } })
  let last2 = null
  for (let i = 0; i < 100; i += 1) {
    last2 = (await host2.call('/composer-autocomplete/suggestion?sessionId=fb2')).json
    if (last2.status === 'ready' || last2.status === 'error') break
    await new Promise(r => setTimeout(r, 15))
  }
  assert.equal(last2.status, 'ready')
  assert.deepEqual(calls2, ['p1/p1-main', 'p2/p2-chat'])
})

test('testPrediction settles with TIMEOUT even when provider ignores AbortSignal', async t => {
  const host = makeHost({
    prepareCall() {
      return new Promise(() => {}) // never resolves and ignores abort
    },
  }, { provider: 'hang', model: 'm', timeoutMs: 120 })
  t.after(host.dispose)
  const started = Date.now()
  const res = await host.call('/composer-autocomplete/test', { body: {} })
  const elapsed = Date.now() - started
  assert.equal(res.json.ok, false)
  assert.equal(res.json.error, 'TIMEOUT')
  assert.ok(elapsed < 800, 'should not hang forever, took ' + elapsed + 'ms')
})

test('ensureHistory releases historyLoading and retries after cooldown via syncSession and SSE heartbeat', async () => {
  const warnings = []
  let readCount = 0
  let shouldHang = true
  const events = [
    { type: 'turn/start', data: { turn: 1 } },
    { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '旧问题' }] } },
    { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '旧回答' }] } } },
    { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } },
  ]
  const manager = createSessionManager({
    ctx: {
      sessions: {
        get: () => ({
          readEvents: () => {
            readCount += 1
            return shouldHang ? new Promise(() => {}) : Promise.resolve(events)
          },
        }),
      },
    },
    privacy: { isPrivate: () => false, excludesHistory: () => false, persistent: true, readError: null },
    preferences: { feedback() {}, observe() {} },
    statsStore: { epoch: 1, mark() {}, recordChoice() {}, recordDropped() {} },
    eventHub: { has: () => false, emitSession() {} },
    presenceTtlMs: 15000, maxStoredExchanges: 40, memoryChars: 600, memoryRounds: 6,
    getEnabled: () => true, getPredictOnOpen: () => true, getContextTurns: () => 3,
    getMemoryEnabled: () => true, isDisposed: () => false, getSettings: () => ({}),
    getLearningEpoch: () => 1, learningEnabled: () => false, variantKeyFor: () => 'v',
    getPredictor: () => ({ maybeGenerate() {} }), warn: (...a) => warnings.push(a),
  })
  const origSetTimeout = globalThis.setTimeout
  globalThis.setTimeout = (fn, ms, ...args) => origSetTimeout(fn, ms === 10000 ? 15 : ms, ...args)
  try {
    // 1. Polling path: timeout leaves initialized=false with cooldown; syncSession retries after cooldown.
    const stPoll = manager.stateOf('hist-poll')
    manager.ensureHistory('hist-poll', stPoll)
    assert.equal(stPoll.historyLoading, true)
    await new Promise(r => origSetTimeout(r, 60))
    assert.equal(stPoll.historyLoading, false)
    assert.equal(stPoll.initialized, false)
    assert.ok(stPoll.historyRetryAfter > Date.now())
    assert.ok(warnings.length >= 1)

    shouldHang = false
    manager.syncSession('hist-poll') // still inside cooldown
    assert.equal(readCount, 1)
    stPoll.historyRetryAfter = Date.now() - 1
    manager.syncSession('hist-poll')
    await new Promise(r => origSetTimeout(r, 30))
    assert.equal(readCount, 2)
    assert.equal(stPoll.initialized, true)
    assert.equal(stPoll.exchanges.length, 1)

    // 2. SSE path: retryPendingHistory (called from heartbeat) recovers after cooldown without syncSession.
    shouldHang = true
    const warnsBeforeSse = warnings.length
    const stSse = manager.stateOf('hist-sse')
    manager.ensureHistory('hist-sse', stSse)
    await new Promise(r => origSetTimeout(r, 60))
    assert.equal(stSse.initialized, false)
    assert.equal(stSse.historyWarned, true)
    assert.equal(warnings.length, warnsBeforeSse + 1)
    assert.equal(readCount, 3)

    // Consecutive failure does not spam repeated warnings for the same session.
    stSse.historyRetryAfter = Date.now() - 1
    manager.retryPendingHistory('hist-sse')
    await new Promise(r => origSetTimeout(r, 60))
    assert.equal(readCount, 4)
    assert.equal(warnings.length, warnsBeforeSse + 1, 'repeated history failure warning is throttled')

    shouldHang = false
    manager.retryPendingHistory('hist-sse') // still inside cooldown
    assert.equal(readCount, 4)
    stSse.historyRetryAfter = Date.now() - 1
    manager.retryPendingHistory('hist-sse')
    await new Promise(r => origSetTimeout(r, 30))
    assert.equal(readCount, 5)
    assert.equal(stSse.initialized, true)
    assert.equal(stSse.historyWarned, false)
    assert.equal(stSse.exchanges.length, 1)

    // 3. Freshly rebuilt state (historyRetryAfter === 0, never loaded) also starts via retryPendingHistory.
    const stFresh = manager.stateOf('hist-fresh')
    assert.equal(stFresh.initialized, false)
    assert.equal(stFresh.historyRetryAfter, 0)
    manager.retryPendingHistory('hist-fresh')
    await new Promise(r => origSetTimeout(r, 30))
    assert.equal(readCount, 6)
    assert.equal(stFresh.initialized, true)
    assert.equal(stFresh.exchanges.length, 1)
  } finally {
    globalThis.setTimeout = origSetTimeout
  }
})

test('AUTH_FAILED skip does not consume maxCandidates quota across providers', async t => {
  for (const maxCandidates of [2, 3]) {
    const calls = []
    const host = makeHost({
      listProviders: async () => [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }],
      listModels: async (id) => id === 'p1'
        ? [{ id: 'p1-backup-1', name: 'P1 Flash 1', provider: 'p1' }, { id: 'p1-backup-2', name: 'P1 Flash 2', provider: 'p1' }]
        : [{ id: 'p2-chat', name: 'P2 Chat', provider: 'p2' }],
      async prepareCall(config) {
        calls.push(config.provider + '/' + config.model)
        if (config.provider === 'p1') throw Object.assign(new Error('bad key'), { code: 'AUTH_FAILED' })
        return { config, async *stream() {
          yield { type: 'text-delta', text: '跨服务商命中' }
          yield { type: 'finish', reason: { kind: 'stop' } }
        } }
      },
    }, { provider: 'p1', model: 'p1-main', fallback: 'any', maxCandidates, timeoutMs: 2000 })
    t.after(host.dispose)

    await host.call('/composer-autocomplete/state', { body: { enabled: true, predictOnOpen: true } })
    await host.call('/composer-autocomplete/suggestion?sessionId=quota-' + maxCandidates)
    const emit = (type, data) => host.handlers.get('session/event')({ id: 'quota-' + maxCandidates }, { type, data })
    emit('turn/start', { turn: 1 })
    emit('user/message', { source: { kind: 'user' }, content: [{ type: 'text', text: '你好' }] })
    emit('assistant/message', { message: { content: [{ type: 'text', text: '你好呀' }] } })
    emit('turn/end', { turn: 1, reason: { kind: 'completed' } })

    let last = null
    for (let i = 0; i < 100; i += 1) {
      last = (await host.call('/composer-autocomplete/suggestion?sessionId=quota-' + maxCandidates)).json
      if (last.status === 'ready' || last.status === 'error') break
      await new Promise(r => setTimeout(r, 15))
    }
    assert.equal(last.status, 'ready', 'maxCandidates=' + maxCandidates + ' should reach p2')
    assert.deepEqual(calls, ['p1/p1-main', 'p2/p2-chat'])
  }
})

test('setPaused caps pausedSessions at 1024 and evicts oldest entry', () => {
  const manager = createSessionManager({
    ctx: {},
    privacy: { isPrivate: () => false, excludesHistory: () => false, persistent: true, readError: null },
    preferences: { feedback() {}, observe() {} },
    statsStore: { epoch: 1, mark() {}, recordChoice() {}, recordDropped() {} },
    eventHub: { has: () => false, emitSession() {} },
    presenceTtlMs: 15000, maxStoredExchanges: 40, memoryChars: 600, memoryRounds: 6,
    getEnabled: () => true, getPredictOnOpen: () => true, getContextTurns: () => 3,
    getMemoryEnabled: () => true, isDisposed: () => false, getSettings: () => ({}),
    getLearningEpoch: () => 1, learningEnabled: () => false, variantKeyFor: () => 'v',
    getPredictor: () => ({ maybeGenerate() {} }), warn() {},
  })
  for (let i = 0; i < 1025; i += 1) manager.setPaused('p-' + i, true)
  assert.equal(manager.pausedSessions.size, 1024)
  assert.equal(manager.pausedSessions.has('p-0'), false)
  assert.equal(manager.pausedSessions.has('p-1'), true)
  assert.equal(manager.pausedSessions.has('p-1024'), true)
})
