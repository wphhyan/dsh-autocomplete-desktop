import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createModelResolver } from '../src/models.js'

function withFakeNow(t, start = 1_000_000) {
  let now = start
  const origNow = Date.now
  Date.now = () => now
  t.after(() => { Date.now = origNow })
  return {
    get: () => now,
    advance: (ms) => { now += ms },
  }
}

function deferred() {
  let resolve, reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

test('per-provider cache reuses same-provider catalog and respects non-empty/empty TTLs', async (t) => {
  const clock = withFakeNow(t)
  let providerCalls = 0
  const modelCalls = new Map()
  const resolver = createModelResolver({
    llm: {
      async listProviders() {
        providerCalls++
        return [{ id: 'p1' }, { id: 'empty-prov' }]
      },
      async listModels(id) {
        modelCalls.set(id, (modelCalls.get(id) || 0) + 1)
        if (id === 'p1') return [{ id: 'p1-fast', name: 'P1 Fast' }]
        return []
      },
    },
  }, () => ({ provider: 'auto', model: 'auto', fallback: 'same' }))

  const first = await resolver.loadModelCatalog(clock.get() + 1500, null, false, 'p1')
  assert.deepEqual(first, [{ provider: 'p1', id: 'p1-fast', name: 'P1 Fast' }])
  assert.equal(providerCalls, 1)
  assert.equal(modelCalls.get('p1'), 1)

  // Within 60s TTL: reuses per-provider cache without hitting llm again.
  clock.advance(59_000)
  const second = await resolver.loadModelCatalog(clock.get() + 1500, null, false, 'p1')
  assert.deepEqual(second, first)
  assert.equal(providerCalls, 1)
  assert.equal(modelCalls.get('p1'), 1)

  // Past 60s TTL: refreshes.
  clock.advance(2_000)
  await resolver.loadModelCatalog(clock.get() + 1500, null, false, 'p1')
  assert.equal(providerCalls, 2)
  assert.equal(modelCalls.get('p1'), 2)

  // Empty provider catalog uses 15s TTL.
  const empty1 = await resolver.loadModelCatalog(clock.get() + 1500, null, false, 'empty-prov')
  assert.deepEqual(empty1, [])
  assert.equal(modelCalls.get('empty-prov'), 1)

  clock.advance(14_000)
  await resolver.loadModelCatalog(clock.get() + 1500, null, false, 'empty-prov')
  assert.equal(modelCalls.get('empty-prov'), 1)

  clock.advance(2_000)
  await resolver.loadModelCatalog(clock.get() + 1500, null, false, 'empty-prov')
  assert.equal(modelCalls.get('empty-prov'), 2)
})

test('loadFallbackCandidates reuses same-provider cache without cross-provider leakage', async () => {
  let providerCalls = 0
  const modelCalls = new Map()
  const resolver = createModelResolver({
    llm: {
      async listProviders() {
        providerCalls++
        return [{ id: 'p1' }, { id: 'p2' }]
      },
      async listModels(id) {
        modelCalls.set(id, (modelCalls.get(id) || 0) + 1)
        if (id === 'p1') return [{ id: 'p1-mini', name: 'P1 Mini' }, { id: 'p1-chat', name: 'P1 Chat' }]
        return [{ id: 'p2-fast', name: 'P2 Fast' }]
      },
    },
  }, () => ({ provider: 'p1', model: 'p1-chat', fallback: 'same' }))

  const existing = [{ provider: 'p1', model: 'p1-chat', source: 'config' }]
  const c1 = await resolver.loadFallbackCandidates(existing, Date.now() + 1500, null, { provider: 'p1', model: 'p1-chat' })
  assert.deepEqual(c1, [{ provider: 'p1', model: 'p1-mini', source: 'catalog' }])
  assert.equal(providerCalls, 1)
  assert.equal(modelCalls.get('p1'), 1)
  assert.equal(modelCalls.get('p2'), undefined)

  // Repeated fallback lookup for same provider reuses cache.
  const c2 = await resolver.loadFallbackCandidates(existing, Date.now() + 1500, null, { provider: 'p1', model: 'p1-chat' })
  assert.deepEqual(c2, c1)
  assert.equal(providerCalls, 1)
  assert.equal(modelCalls.get('p1'), 1)
  assert.equal(modelCalls.get('p2'), undefined)
})

test('per-provider cache is bounded and evicts least-recently-used entries', async (t) => {
  const clock = withFakeNow(t)
  const modelCalls = new Map()
  const providers = Array.from({ length: 70 }, (_, i) => ({ id: `prov-${i}` }))
  const resolver = createModelResolver({
    llm: {
      async listProviders() { return providers },
      async listModels(id) {
        modelCalls.set(id, (modelCalls.get(id) || 0) + 1)
        return [{ id: `${id}-m`, name: `${id} Model` }]
      },
    },
  }, () => ({ provider: 'auto', model: 'auto', fallback: 'same' }))

  for (let i = 0; i < 70; i++) {
    await resolver.loadModelCatalog(clock.get() + 1500, null, false, `prov-${i}`)
  }
  assert.equal(modelCalls.get('prov-0'), 1)
  assert.equal(modelCalls.get('prov-69'), 1)

  // Most recent provider is still cached.
  await resolver.loadModelCatalog(clock.get() + 1500, null, false, 'prov-69')
  assert.equal(modelCalls.get('prov-69'), 1)

  // Oldest provider was evicted by bounded capacity and must be refetched.
  await resolver.loadModelCatalog(clock.get() + 1500, null, false, 'prov-0')
  assert.equal(modelCalls.get('prov-0'), 2)
})

test('normal errors, timeouts, and aborts are never cached as complete results', async () => {
  let mode = 'listProvidersError'
  let providerCalls = 0
  let modelCalls = 0
  const resolver = createModelResolver({
    llm: {
      async listProviders() {
        providerCalls++
        if (mode === 'listProvidersError') throw new Error('boom')
        return [{ id: 'p1' }]
      },
      async listModels() {
        modelCalls++
        if (mode === 'listModelsError') throw new Error('provider down')
        if (mode === 'timeout') return new Promise(() => {})
        if (mode === 'abort') return new Promise(() => {})
        return [{ id: 'p1-fast', name: 'P1 Fast' }]
      },
    },
  }, () => ({ provider: 'auto', model: 'auto', fallback: 'any' }))

  // 1. Normal error in listProviders()
  assert.deepEqual(await resolver.loadModelCatalog(Date.now() + 1500), [])
  assert.equal(providerCalls, 1)

  // 2. Normal error in listModels() (scoped and unscoped)
  mode = 'listModelsError'
  assert.deepEqual(await resolver.loadModelCatalog(Date.now() + 1500, null, false, 'p1'), [])
  assert.deepEqual(await resolver.loadModelCatalog(Date.now() + 1500), [])
  assert.equal(modelCalls, 2)

  // 3. Timeout
  mode = 'timeout'
  await assert.rejects(
    () => resolver.loadModelCatalog(Date.now() + 25, null, false, 'p1'),
    (err) => err?.code === 'TIMEOUT',
  )

  // 4. Abort
  mode = 'abort'
  const ac = new AbortController()
  setTimeout(() => ac.abort(), 15)
  assert.deepEqual(await resolver.loadModelCatalog(Date.now() + 1500, ac.signal, false, 'p1'), [])

  // 5. Recovery succeeds and caches cleanly
  mode = 'ok'
  const recovered = await resolver.loadModelCatalog(Date.now() + 1500)
  assert.deepEqual(recovered, [{ provider: 'p1', id: 'p1-fast', name: 'P1 Fast' }])
  const callsBefore = modelCalls
  assert.deepEqual(await resolver.loadModelCatalog(Date.now() + 1500), recovered)
  assert.equal(modelCalls, callsBefore)
})

test('partial failure does not cache full catalog, reuses healthy provider, and recovers on retry', async () => {
  let failP2 = true
  let providerCalls = 0
  const modelCalls = new Map()
  const resolver = createModelResolver({
    llm: {
      async listProviders() {
        providerCalls++
        return [{ id: 'p1' }, { id: 'p2' }]
      },
      async listModels(id) {
        modelCalls.set(id, (modelCalls.get(id) || 0) + 1)
        if (id === 'p1') return [{ id: 'p1-fast', name: 'P1 Fast' }]
        if (id === 'p2' && failP2) throw new Error('p2 503')
        return [{ id: 'p2-mini', name: 'P2 Mini' }]
      },
    },
  }, () => ({ provider: 'auto', model: 'auto', fallback: 'any' }))

  // First full fetch: p1 succeeds, p2 fails -> returns p1, full cache NOT populated.
  const partial = await resolver.loadModelCatalog(Date.now() + 1500)
  assert.deepEqual(partial, [{ provider: 'p1', id: 'p1-fast', name: 'P1 Fast' }])
  assert.equal(providerCalls, 1)
  assert.equal(modelCalls.get('p1'), 1)
  assert.equal(modelCalls.get('p2'), 1)

  // Recovery: p2 comes back. Full fetch retries, reuses cached p1, fetches p2, and caches full catalog.
  failP2 = false
  const full = await resolver.loadModelCatalog(Date.now() + 1500)
  assert.deepEqual(full, [
    { provider: 'p1', id: 'p1-fast', name: 'P1 Fast' },
    { provider: 'p2', id: 'p2-mini', name: 'P2 Mini' },
  ])
  assert.equal(providerCalls, 2)
  assert.equal(modelCalls.get('p1'), 1)
  assert.equal(modelCalls.get('p2'), 2)

  // Subsequent full fetch hits full cache with zero provider/model calls.
  const cached = await resolver.loadModelCatalog(Date.now() + 1500)
  assert.deepEqual(cached, full)
  assert.equal(providerCalls, 2)
  assert.equal(modelCalls.get('p1'), 1)
  assert.equal(modelCalls.get('p2'), 2)
})

test('forceRefresh invalidates full and scoped caches even if the refresh fails', async () => {
  let version = 1
  let failAll = false
  const modelCalls = new Map()
  const resolver = createModelResolver({
    llm: {
      async listProviders() {
        if (failAll) throw new Error('refresh failed')
        return [{ id: 'p1' }, { id: 'p2' }]
      },
      async listModels(id) {
        modelCalls.set(id, (modelCalls.get(id) || 0) + 1)
        return [{ id: `${id}-v${version}`, name: `${id} v${version}` }]
      },
    },
  }, () => ({ provider: 'auto', model: 'auto', fallback: 'any' }))

  // Populate full + per-provider caches.
  await resolver.loadModelCatalog(Date.now() + 1500)
  assert.equal(modelCalls.get('p1'), 1)
  assert.equal(modelCalls.get('p2'), 1)

  // Scoped forceRefresh invalidates p1 + full cache, leaves p2 cached.
  version = 2
  const p1Refreshed = await resolver.loadModelCatalog(Date.now() + 1500, null, true, 'p1')
  assert.deepEqual(p1Refreshed, [{ provider: 'p1', id: 'p1-v2', name: 'p1 v2' }])
  assert.equal(modelCalls.get('p1'), 2)
  assert.equal(modelCalls.get('p2'), 1)

  // Full lookup now misses full cache, reuses p1 (v2) and p2 (v1) from provider cache.
  const combined = await resolver.loadModelCatalog(Date.now() + 1500)
  assert.deepEqual(combined, [
    { provider: 'p1', id: 'p1-v2', name: 'p1 v2' },
    { provider: 'p2', id: 'p2-v1', name: 'p2 v1' },
  ])
  assert.equal(modelCalls.get('p1'), 2)
  assert.equal(modelCalls.get('p2'), 1)

  // Full forceRefresh that fails still invalidates previous caches.
  failAll = true
  assert.deepEqual(await resolver.loadModelCatalog(Date.now() + 1500, null, true), [])

  // Next non-forced lookup must refetch instead of returning invalidated stale cache.
  failAll = false
  version = 3
  const fresh = await resolver.loadModelCatalog(Date.now() + 1500)
  assert.deepEqual(fresh, [
    { provider: 'p1', id: 'p1-v3', name: 'p1 v3' },
    { provider: 'p2', id: 'p2-v3', name: 'p2 v3' },
  ])
  assert.equal(modelCalls.get('p1'), 3)
  assert.equal(modelCalls.get('p2'), 2)
})

test('older in-flight requests never overwrite newer cache entries or forceRefresh invalidations', async () => {
  const slowP1 = deferred()
  let callNum = 0
  const resolver = createModelResolver({
    llm: {
      async listProviders() { return [{ id: 'p1' }, { id: 'p2' }] },
      async listModels(id) {
        if (id === 'p1') {
          callNum++
          if (callNum === 1) return slowP1.promise
          if (callNum === 2) return [{ id: 'p1-new', name: 'P1 New' }]
          throw new Error('forced refresh failed')
        }
        return [{ id: 'p2-ok', name: 'P2 OK' }]
      },
    },
  }, () => ({ provider: 'auto', model: 'auto', fallback: 'any' }))

  // Start slow older scoped request for p1 (callNum=1).
  const olderReq = resolver.loadModelCatalog(Date.now() + 1500, null, false, 'p1')
  // Wait a microtask so olderReq enters listModels('p1').
  await Promise.resolve()

  // Concurrent newer forceRefresh for p1 finishes first (callNum=2).
  const newerRes = await resolver.loadModelCatalog(Date.now() + 1500, null, true, 'p1')
  assert.deepEqual(newerRes, [{ provider: 'p1', id: 'p1-new', name: 'P1 New' }])

  // Now olderReq resolves with stale data; it must NOT overwrite newer cache.
  slowP1.resolve([{ id: 'p1-stale', name: 'P1 Stale' }])
  assert.deepEqual(await olderReq, [{ provider: 'p1', id: 'p1-stale', name: 'P1 Stale' }])

  const cachedAfter = await resolver.loadModelCatalog(Date.now() + 1500, null, false, 'p1')
  assert.deepEqual(cachedAfter, [{ provider: 'p1', id: 'p1-new', name: 'P1 New' }])
})

test('older in-flight full request does not repopulate cache after a failed forceRefresh', async () => {
  const slowFull = deferred()
  let listCount = 0
  const resolver = createModelResolver({
    llm: {
      async listProviders() {
        listCount++
        if (listCount === 1) return [{ id: 'p1' }]
        if (listCount === 2) throw new Error('refresh outage')
        return [{ id: 'p1' }]
      },
      async listModels() {
        if (listCount === 1) return slowFull.promise
        return [{ id: 'p1-recovered', name: 'P1 Recovered' }]
      },
    },
  }, () => ({ provider: 'auto', model: 'auto', fallback: 'any' }))

  const olderFull = resolver.loadModelCatalog(Date.now() + 1500)
  await Promise.resolve()

  // Newer forceRefresh invalidates and fails.
  assert.deepEqual(await resolver.loadModelCatalog(Date.now() + 1500, null, true), [])

  // Older request finishes after invalidation; must NOT cache stale result.
  slowFull.resolve([{ id: 'p1-stale', name: 'P1 Stale' }])
  await olderFull

  // Next call must fetch fresh data instead of serving p1-stale.
  const fresh = await resolver.loadModelCatalog(Date.now() + 1500)
  assert.deepEqual(fresh, [{ provider: 'p1', id: 'p1-recovered', name: 'P1 Recovered' }])
})

test('assembling a full catalog does not extend a reused provider TTL', async t => {
  const clock = withFakeNow(t)
  let n = 0
  const resolver = createModelResolver({ llm: {
    listProviders: () => [{ id: 'p' }],
    listModels: () => [{ id: 'version-' + ++n }],
  } }, () => ({}))
  const scoped = () => resolver.loadModelCatalog(Date.now() + 1500, null, false, 'p')
  await scoped()
  clock.advance(59000)
  assert.equal((await resolver.listAvailableModels())[0].id, 'version-1')
  clock.advance(1001)
  assert.equal((await scoped())[0].id, 'version-2')
  assert.equal((await resolver.listAvailableModels())[0].id, 'version-2')
})

test('settings scan uses two slots, retains provider order and retries only failed providers', async () => {
  const first = deferred(), third = deferred()
  let pending = 0, peak = 0, failed = false
  const calls = []
  const resolver = createModelResolver({ llm: {
    listProviders: () => ['a', 'b', 'c', 'd'].map(id => ({ id })),
    async listModels(id) {
      calls.push(id)
      peak = Math.max(peak, ++pending)
      try {
        if (id === 'a') await first.promise
        if (id === 'b' && !failed) { failed = true; throw new Error('offline') }
        if (id === 'c') third.resolve()
        return [{ id: 'model' }]
      } finally { pending-- }
    },
  } }, () => ({}))
  const list = resolver.listAvailableModels(true)
  await third.promise
  first.resolve()
  assert.deepEqual((await list).map(m => m.provider), ['a', 'c', 'd'])
  assert.equal(peak, 2)
  assert.deepEqual((await resolver.listAvailableModels()).map(m => m.provider), ['a', 'b', 'c', 'd'])
  assert.deepEqual(calls, ['a', 'b', 'c', 'd', 'b'])
})

test('a cancelled directory scan launches no queued queries and caches no late results', async () => {
  const started = deferred(), held = deferred()
  const ctrl = new AbortController()
  const calls = []
  const resolver = createModelResolver({ llm: {
    listProviders: () => ['a', 'b', 'c'].map(id => ({ id })),
    async listModels(id) {
      calls.push(id)
      if (calls.length === 2) started.resolve()
      await held.promise
      return [{ id: 'model' }]
    },
  } }, () => ({}))
  const scan = resolver.loadModelCatalog(Date.now() + 1000, ctrl.signal, false, null, true)
  await started.promise
  ctrl.abort()
  assert.deepEqual(await scan, [])
  held.resolve()
  assert.deepEqual(calls, ['a', 'b'])
  assert.equal((await resolver.listAvailableModels()).length, 3)
  assert.deepEqual(calls, ['a', 'b', 'a', 'b', 'c'])
})

test('an expired scan stops scheduling more providers without losing fast results', async () => {
  const calls = []
  const held = deferred()
  const resolver = createModelResolver({ llm: {
    listProviders: () => ['a', 'b', 'c', 'd'].map(id => ({ id })),
    listModels(id) {
      calls.push(id)
      return id === 'b' ? [{ id: 'fast' }] : held.promise
    },
  } }, () => ({}))
  const result = await resolver.loadModelCatalog(Date.now() + 60, null, false, null, true)
  assert.deepEqual(calls, ['a', 'b', 'c'])
  assert.deepEqual(result.map(m => m.provider), ['b'])
  held.resolve([{ id: 'late' }])
  assert.equal((await resolver.listAvailableModels()).length, 4)
})

test('explicit pinned model with fallback=any loads cross-provider candidates and strict returns none', async () => {
  let fallback = 'any'
  const resolver = createModelResolver({
    llm: {
      listProviders: async () => [{ id: 'primary' }, { id: 'backup' }],
      listModels: async (id) => id === 'primary'
        ? [{ id: 'primary-chat', name: 'Primary Chat' }]
        : [{ id: 'backup-flash', name: 'Backup Flash' }],
    },
  }, () => ({ provider: 'primary', model: 'primary-chat', fallback }))

  const existing = [{ provider: 'primary', model: 'primary-chat', source: 'config' }]
  const anyFallback = await resolver.loadFallbackCandidates(existing, Date.now() + 1500, null, null)
  assert.deepEqual(anyFallback, [{ provider: 'backup', model: 'backup-flash', source: 'catalog' }])

  fallback = 'strict'
  const strictFallback = await resolver.loadFallbackCandidates(existing, Date.now() + 1500, null, null)
  assert.deepEqual(strictFallback, [])
})

test('catalog ranking penalizes o1/o3/o4/r1 reasoning models behind non-reasoning fast models', async () => {
  const resolver = createModelResolver({
    llm: {
      listProviders: async () => [{ id: 'p' }],
      listModels: async () => [
        { id: 'o1-mini', name: 'o1-mini' },
        { id: 'o3-mini', name: 'o3-mini' },
        { id: 'deepseek-r1', name: 'DeepSeek R1' },
        { id: 'gpt-4o-mini', name: 'GPT-4o Mini' },
      ],
    },
  }, () => ({ provider: 'auto', model: 'auto', fallback: 'any' }))

  const list = await resolver.listAvailableModels()
  assert.equal(list[0].id, 'gpt-4o-mini')
})

test('model-only override with provider=auto and fallback=same falls back within session provider', async () => {
  const resolver = createModelResolver({
    llm: {
      listProviders: async () => [{ id: 'openai' }, { id: 'deepseek' }],
      listModels: async (id) => id === 'openai'
        ? [{ id: 'gpt-4o-mini', name: 'GPT-4o mini' }, { id: 'gpt-4o', name: 'GPT-4o' }]
        : [{ id: 'deepseek-chat', name: 'DeepSeek Chat' }],
    },
  }, () => ({ provider: 'auto', model: 'deepseek-chat', fallback: 'same' }))

  const sessionModel = { provider: 'openai', model: 'gpt-4o' }
  const known = resolver.buildKnownCandidates(sessionModel)
  const fallback = await resolver.loadFallbackCandidates(known, Date.now() + 1500, null, sessionModel)
  assert.deepEqual(fallback, [
    { provider: 'openai', model: 'gpt-4o-mini', source: 'catalog' },
    { provider: 'openai', model: 'gpt-4o', source: 'catalog' },
  ])
})
