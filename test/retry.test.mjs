import assert from 'node:assert/strict'
import { subscribeSession } from '../client/transport.js'

function createFakeEnv() {
  let now = 0
  let nextTimerId = 1
  const timers = new Map()
  const docListeners = new Map()
  const streams = []
  let hidden = false

  const origDateNow = Date.now
  const origSetTimeout = globalThis.setTimeout
  const origClearTimeout = globalThis.clearTimeout
  const origFetch = globalThis.fetch
  const origDocument = globalThis.document
  const origEventSource = globalThis.EventSource

  Date.now = () => now
  globalThis.setTimeout = (fn, ms = 0) => {
    const id = nextTimerId++
    const delay = Math.max(0, Number(ms) || 0)
    timers.set(id, { id, fn, at: now + delay, delay })
    return id
  }
  globalThis.clearTimeout = (id) => {
    timers.delete(id)
  }

  globalThis.document = {
    get hidden() { return hidden },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set())
      docListeners.get(type).add(fn)
    },
    removeEventListener(type, fn) {
      docListeners.get(type)?.delete(fn)
    },
  }

  class FakeEventSource {
    constructor(url) {
      this.url = url
      this.closed = false
      this.listeners = new Map()
      streams.push(this)
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set())
      this.listeners.get(type).add(fn)
    }
    emit(type, ev = {}) {
      for (const fn of [...(this.listeners.get(type) || [])]) fn(ev)
    }
    close() {
      this.closed = true
    }
  }

  const flush = async () => {
    for (let i = 0; i < 6; i++) {
      await Promise.resolve()
    }
  }

  const advance = async (ms) => {
    const target = now + ms
    while (true) {
      let earliest = null
      for (const t of timers.values()) {
        if (t.at <= target && (!earliest || t.at < earliest.at || (t.at === earliest.at && t.id < earliest.id))) {
          earliest = t
        }
      }
      if (!earliest) break
      now = earliest.at
      timers.delete(earliest.id)
      earliest.fn()
      await flush()
    }
    now = target
    await flush()
  }

  const setHidden = async (value) => {
    hidden = value
    for (const fn of [...(docListeners.get('visibilitychange') || [])]) fn()
    await flush()
  }

  const setEventSource = (enabled) => {
    if (enabled) globalThis.EventSource = FakeEventSource
    else delete globalThis.EventSource
  }

  const setFetch = (fn) => {
    globalThis.fetch = fn
  }

  const nextScheduledDelay = () => {
    const list = [...timers.values()].sort((a, b) => a.at - b.at)
    return list.length ? list[0].at - now : null
  }

  const restore = () => {
    Date.now = origDateNow
    globalThis.setTimeout = origSetTimeout
    globalThis.clearTimeout = origClearTimeout
    globalThis.fetch = origFetch
    if (origDocument === undefined) delete globalThis.document
    else globalThis.document = origDocument
    if (origEventSource === undefined) delete globalThis.EventSource
    else globalThis.EventSource = origEventSource
  }

  return {
    get now() { return now },
    timers,
    docListeners,
    streams,
    flush,
    advance,
    setHidden,
    setEventSource,
    setFetch,
    nextScheduledDelay,
    restore,
  }
}

// 1. Consecutive polling failures back off from 650ms doubling up to 10s, with disconnect cleanup.
{
  const env = createFakeEnv()
  try {
    env.setEventSource(false)
    const fetchTimes = []
    let mode = 'reject'
    env.setFetch(async (_url, init) => {
      fetchTimes.push(env.now)
      if (mode === 'reject') throw new Error('network down')
      if (mode === 'http500') return { ok: false, status: 500, json: async () => ({}) }
      if (mode === 'timeout') {
        return await new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(new Error('aborted')))
        })
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, status: 'idle' }) }
    })

    const pollOwners = new Map()
    const state = { enabled: true, generation: 1, writing: null }
    let interruptedCount = 0
    let clearCount = 0
    const payloads = []

    const dispose = subscribeSession({
      sid: 's1',
      eligible: false,
      state,
      pollOwners,
      API: '/api',
      MAX_AGE_MS: 4000,
      POLL_MS: 650,
      clear: () => { clearCount++ },
      applyPayload: (j) => { payloads.push(j); return 650 },
      interrupted: () => { interruptedCount++ },
    })
    await env.flush()

    // Failure 1 -> 650ms
    assert.deepEqual(fetchTimes, [0])
    assert.equal(interruptedCount, 1)
    assert.equal(clearCount, 1)
    assert.equal(env.nextScheduledDelay(), 650)

    // Failure 2 (HTTP 500) -> 1300ms
    mode = 'http500'
    await env.advance(650)
    assert.deepEqual(fetchTimes, [0, 650])
    assert.equal(interruptedCount, 2)
    assert.equal(clearCount, 2)
    assert.equal(env.nextScheduledDelay(), 1300)

    // Failure 3 -> 2600ms
    mode = 'reject'
    await env.advance(1300)
    assert.deepEqual(fetchTimes, [0, 650, 1950])
    assert.equal(env.nextScheduledDelay(), 2600)

    // Failure 4 -> 5200ms
    await env.advance(2600)
    assert.deepEqual(fetchTimes, [0, 650, 1950, 4550])
    assert.equal(env.nextScheduledDelay(), 5200)

    // Failure 5 -> capped at 10000ms
    await env.advance(5200)
    assert.deepEqual(fetchTimes, [0, 650, 1950, 4550, 9750])
    assert.equal(env.nextScheduledDelay(), 10000)

    // Failure 6 -> stays capped at 10000ms
    await env.advance(10000)
    assert.deepEqual(fetchTimes, [0, 650, 1950, 4550, 9750, 19750])
    assert.equal(env.nextScheduledDelay(), 10000)
    assert.equal(interruptedCount, 6)
    assert.equal(clearCount, 6)

    // Valid response resets backoff back to 650ms
    mode = 'ok'
    await env.advance(10000)
    assert.equal(payloads.length, 1)
    assert.equal(env.nextScheduledDelay(), 650)

    // Subsequent failure after valid response starts again at 650ms, then 1300ms
    mode = 'timeout'
    await env.advance(650) // fetch starts at 30400, hangs until MAX_AGE_MS (4000ms)
    await env.advance(4000) // aborts at 34400 -> failure 1 -> 650ms
    assert.equal(interruptedCount, 7)
    assert.equal(clearCount, 7)
    assert.equal(env.nextScheduledDelay(), 650)

    mode = 'reject'
    await env.advance(650) // failure 2 -> 1300ms
    assert.equal(env.nextScheduledDelay(), 1300)

    dispose()
  } finally {
    env.restore()
  }
}

// 2. Hidden pauses polling and cleans up; becoming visible syncs immediately.
{
  const env = createFakeEnv()
  try {
    env.setEventSource(false)
    const fetchTimes = []
    let shouldFail = true
    env.setFetch(async () => {
      fetchTimes.push(env.now)
      if (shouldFail) throw new Error('offline')
      return { ok: true, status: 200, json: async () => ({ ok: true, status: 'idle' }) }
    })

    const pollOwners = new Map()
    const state = { enabled: true, generation: 1, writing: null }
    let interruptedCount = 0
    let clearCount = 0

    const dispose = subscribeSession({
      sid: 's2',
      eligible: false,
      state,
      pollOwners,
      API: '/api',
      MAX_AGE_MS: 5000,
      POLL_MS: 650,
      clear: () => { clearCount++ },
      applyPayload: () => 650,
      interrupted: () => { interruptedCount++ },
    })
    await env.flush()
    await env.advance(650) // fail #2 -> next scheduled at +1300ms
    assert.deepEqual(fetchTimes, [0, 650])
    assert.equal(env.nextScheduledDelay(), 1300)

    const interruptedBeforeHide = interruptedCount
    const clearBeforeHide = clearCount

    // Hide document -> pauses timers and cleans up without marking interrupted
    await env.setHidden(true)
    assert.equal(interruptedCount, interruptedBeforeHide)
    assert.equal(clearCount, clearBeforeHide + 1)
    assert.equal(env.timers.size, 0)

    // Advance long duration while hidden -> zero polls
    await env.advance(30000)
    assert.deepEqual(fetchTimes, [0, 650])

    // Become visible -> syncs immediately without waiting for old backoff
    shouldFail = false
    await env.setHidden(false)
    assert.deepEqual(fetchTimes, [0, 650, 30650])
    assert.equal(env.nextScheduledDelay(), 650)

    // Subsequent failure after successful resume sync starts at 650ms
    shouldFail = true
    await env.advance(650)
    assert.equal(env.nextScheduledDelay(), 650)

    dispose()
  } finally {
    env.restore()
  }
}

// 3. Preserves SSE reconnection opportunity during poll backoff, and valid SSE frame resets poll backoff.
{
  const env = createFakeEnv()
  try {
    env.setEventSource(true)
    const fetchTimes = []
    env.setFetch(async () => {
      fetchTimes.push(env.now)
      throw new Error('poll failed')
    })

    const pollOwners = new Map()
    const state = { enabled: true, generation: 1, writing: null }
    let interruptedCount = 0
    let clearCount = 0
    const payloads = []

    const dispose = subscribeSession({
      sid: 's3',
      eligible: true,
      state,
      pollOwners,
      API: '/api',
      MAX_AGE_MS: 5000,
      POLL_MS: 650,
      clear: () => { clearCount++ },
      applyPayload: (j) => { payloads.push(j); return 650 },
      interrupted: () => { interruptedCount++ },
    })
    await env.flush()

    // Initial transport opens SSE #1
    assert.equal(env.streams.length, 1)
    assert.equal(fetchTimes.length, 0)

    // SSE #1 errors at t=0 -> closes SSE, cleans up, sets sseRetryAt=5000, runs immediate fallback poll
    env.streams[0].emit('error')
    await env.flush()
    assert.equal(env.streams[0].closed, true)
    assert.equal(interruptedCount, 2) // 1 from SSE error + 1 from fallback poll failure
    assert.equal(clearCount, 2)
    assert.deepEqual(fetchTimes, [0])
    assert.equal(env.nextScheduledDelay(), 650)

    // Fail #2 at t=650 -> 1300ms (t=1950)
    await env.advance(650)
    assert.equal(env.nextScheduledDelay(), 1300)

    // Fail #3 at t=1950 -> 2600ms (t=4550)
    await env.advance(1300)
    assert.equal(env.nextScheduledDelay(), 2600)

    // Fail #4 at t=4550 -> poll backoff wants 5200ms, but sseRetryAt is 5000, so clamped to 450ms!
    await env.advance(2600)
    assert.deepEqual(fetchTimes, [0, 650, 1950, 4550])
    assert.equal(env.nextScheduledDelay(), 450)

    // At t=5000 -> reconnects SSE #2 instead of skipping past sseRetryAt
    await env.advance(450)
    assert.equal(env.streams.length, 2)
    assert.deepEqual(fetchTimes, [0, 650, 1950, 4550])

    // Valid SSE frame resets both SSE backoff and poll backoff
    env.streams[1].emit('state', { data: JSON.stringify({ ok: true, suggestion: { text: 'hello' } }) })
    await env.flush()
    assert.equal(payloads.length, 1)

    // If SSE #2 later fails and fallback poll fails, poll backoff starts fresh at 650ms
    env.streams[1].emit('error')
    await env.flush()
    assert.equal(env.streams[1].closed, true)
    assert.equal(env.nextScheduledDelay(), 650)

    // Dispose cleans up listener, SSE, timers, and pollOwners
    dispose()
    assert.equal(pollOwners.has('s3'), false)
    assert.equal(env.docListeners.get('visibilitychange')?.size || 0, 0)
    const countAfterDispose = fetchTimes.length
    await env.advance(20000)
    assert.equal(fetchTimes.length, countAfterDispose)
  } finally {
    env.restore()
  }
}

console.log('retry.test.mjs: all assertions passed')
