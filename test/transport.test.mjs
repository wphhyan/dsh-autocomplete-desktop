import assert from 'node:assert/strict'
import { test } from 'node:test'
import { subscribeSession } from '../client/transport.js'

test('owner.refresh triggers immediate poll while in polling fallback (no EventSource)', async (t) => {
  const origEventSource = globalThis.EventSource
  const origFetch = globalThis.fetch
  const origDocument = globalThis.document
  const origWindow = globalThis.window
  t.after(() => {
    globalThis.EventSource = origEventSource
    globalThis.fetch = origFetch
    globalThis.document = origDocument
    globalThis.window = origWindow
  })

  globalThis.EventSource = undefined
  globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} }
  globalThis.window = { addEventListener() {}, removeEventListener() {} }
  let fetchCalls = 0
  globalThis.fetch = async () => {
    fetchCalls += 1
    return { ok: true, json: async () => ({ ok: true, status: 'idle' }) }
  }

  const pollOwners = new Map()
  let cleared = 0
  const stop = subscribeSession({
    sid: 's1', eligible: true, pollOwners, API: '/composer-autocomplete',
    MAX_AGE_MS: 5000, POLL_MS: 10000,
    clear: () => { cleared += 1 },
    applyPayload: () => 10000,
    interrupted: () => {},
    state: { enabled: true, generation: 1, writing: null },
  })
  t.after(stop)
  await new Promise(r => setTimeout(r, 20))
  assert.equal(fetchCalls, 1)

  pollOwners.get('s1').refresh()
  await new Promise(r => setTimeout(r, 20))
  assert.equal(cleared, 0, 'non-invalidating refresh polls without clearing active ghost text')
  assert.equal(fetchCalls, 2, 'refresh immediately polls when SSE is unavailable')

  pollOwners.get('s1').refresh(true)
  await new Promise(r => setTimeout(r, 20))
  assert.equal(cleared, 1, 'invalidating refresh clears stale suggestion before polling')
  assert.equal(fetchCalls, 3)
})

test('online event resets SSE backoff, reconnects immediately, and cleans up listener on dispose', async (t) => {
  const origEventSource = globalThis.EventSource
  const origFetch = globalThis.fetch
  const origDocument = globalThis.document
  const origWindow = globalThis.window
  t.after(() => {
    globalThis.EventSource = origEventSource
    globalThis.fetch = origFetch
    globalThis.document = origDocument
    globalThis.window = origWindow
  })

  const windowListeners = new Map()
  const instances = []
  globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} }
  globalThis.window = {
    addEventListener(type, fn) { windowListeners.set(type, fn) },
    removeEventListener(type, fn) { if (windowListeners.get(type) === fn) windowListeners.delete(type) },
  }
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ ok: true, status: 'idle' }) })
  globalThis.EventSource = class FakeEventSource {
    constructor(url) {
      this.url = url
      this.listeners = new Map()
      this.closed = false
      instances.push(this)
    }
    addEventListener(type, fn) { this.listeners.set(type, fn) }
    emit(type, ev) { this.listeners.get(type)?.(ev) }
    close() { this.closed = true }
  }

  const pollOwners = new Map()
  const stop = subscribeSession({
    sid: 's-net', eligible: true, pollOwners, API: '/composer-autocomplete',
    MAX_AGE_MS: 5000, POLL_MS: 10000,
    clear: () => {},
    applyPayload: () => 10000,
    interrupted: () => {},
    state: { enabled: true, generation: 1, writing: null },
  })
  assert.equal(instances.length, 1)
  assert.ok(windowListeners.has('online'), 'registers online listener')

  // Simulate SSE drop; enters polling fallback with future sseRetryAt backoff.
  instances[0].emit('error', {})
  await new Promise(r => setTimeout(r, 20))
  assert.equal(instances.length, 1)

  // Network recovery fires online event -> must reconnect SSE immediately.
  windowListeners.get('online')()
  assert.equal(instances.length, 2, 'online event immediately opens a new EventSource')

  stop()
  assert.equal(windowListeners.has('online'), false, 'online listener removed on dispose')
})

test('hiding document pauses transport without calling interrupted()', async (t) => {
  const origEventSource = globalThis.EventSource
  const origFetch = globalThis.fetch
  const origDocument = globalThis.document
  const origWindow = globalThis.window
  t.after(() => {
    globalThis.EventSource = origEventSource
    globalThis.fetch = origFetch
    globalThis.document = origDocument
    globalThis.window = origWindow
  })
  const docListeners = new Map()
  const doc = {
    hidden: false,
    addEventListener(type, fn) { docListeners.set(type, fn) },
    removeEventListener(type, fn) { if (docListeners.get(type) === fn) docListeners.delete(type) },
  }
  globalThis.document = doc
  globalThis.window = { addEventListener() {}, removeEventListener() {} }
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ ok: true, status: 'idle' }) })
  globalThis.EventSource = class FakeEventSource {
    constructor() {}
    addEventListener() {}
    close() {}
  }
  let interruptions = 0
  let clears = 0
  const stop = subscribeSession({
    sid: 's-vis', eligible: true, pollOwners: new Map(), API: '/composer-autocomplete',
    MAX_AGE_MS: 5000, POLL_MS: 10000,
    clear: () => { clears += 1 },
    applyPayload: () => 10000,
    interrupted: () => { interruptions += 1 },
    state: { enabled: true, generation: 1, writing: null },
  })
  t.after(stop)
  doc.hidden = true
  docListeners.get('visibilitychange')()
  assert.equal(interruptions, 0, 'visibility hide must not trigger interrupted()')
  assert.ok(clears >= 1)
})
