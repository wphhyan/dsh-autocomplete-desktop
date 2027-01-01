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
  assert.equal(manager.states.has('s-priv'), false)
  assert.equal(manager.privacyRevisions.get('s-priv'), 99)

  // Next eviction must pick s-1 (oldest non-SSE, lastEventAt=10), NOT s-0 (SSE subscriber).
  manager.stateOf('s-new-2')
  assert.equal(manager.states.has('s-0'), true, 'active SSE session is preserved')
  assert.equal(manager.states.has('s-1'), false, 'oldest inactive session is evicted')
  assert.equal(manager.pausedSessions.has('s-1'), false, 'pausedSessions cleaned on eviction')
  assert.equal(manager.privacyRevisions.has('s-1'), false, 'non-private privacyRevisions cleaned on eviction')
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
