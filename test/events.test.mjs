import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { createEventHub } from '../src/events.js'

function installFakeClock(t, startAt = 1_700_000_000_000) {
  const origSet = globalThis.setInterval
  const origClear = globalThis.clearInterval
  const origNow = Date.now
  let now = startAt
  const timers = []

  globalThis.setInterval = (fn, ms) => {
    const handle = {
      fn,
      ms,
      nextAt: now + ms,
      cleared: false,
      unrefCount: 0,
      unref() { this.unrefCount += 1; return this },
    }
    timers.push(handle)
    return handle
  }
  globalThis.clearInterval = (handle) => {
    if (handle) handle.cleared = true
  }
  Date.now = () => now

  t.after(() => {
    globalThis.setInterval = origSet
    globalThis.clearInterval = origClear
    Date.now = origNow
  })

  return {
    timers,
    activeTimers: () => timers.filter(h => !h.cleared),
    advance(ms) {
      const target = now + ms
      while (true) {
        let next = null
        for (const h of timers) {
          if (!h.cleared && h.nextAt <= target && (!next || h.nextAt < next.nextAt)) next = h
        }
        if (!next) break
        now = next.nextAt
        next.nextAt += next.ms
        next.fn()
      }
      now = target
    },
  }
}

function makeClient({ failWrite = false, failAfter = Infinity, emitCloseOnEnd = false, destroyed = false } = {}) {
  const req = new EventEmitter()
  const res = new EventEmitter()
  const chunks = []
  let writes = 0
  res.writableEnded = false
  res.destroyed = destroyed
  res.head = null
  res.writeHead = (status, headers) => { res.head = { status, headers } }
  res.write = (chunk) => {
    writes += 1
    if (failWrite || writes > failAfter) throw new Error('write failed')
    chunks.push(chunk)
    return true
  }
  res.end = () => {
    res.writableEnded = true
    if (emitCloseOnEnd) res.emit('close')
  }
  const events = () => chunks.map((chunk) => {
    const [eventLine, dataLine] = chunk.trim().split('\n')
    return { event: eventLine.slice('event: '.length), data: JSON.parse(dataLine.slice('data: '.length)) }
  })
  return { req, res, chunks, events }
}

test('shares one 3500ms unrefed timer per sid, broadcasts one ping snapshot, isolates sessions, and fires onEmpty', (t) => {
  const clock = installFakeClock(t)
  const emptied = []
  const heartbeatCalls = []
  let seq = 0
  const hub = createEventHub({
    onEmpty: sid => emptied.push(sid),
    onHeartbeat: (sid) => {
      heartbeatCalls.push(sid)
      return { sid, seq: ++seq }
    },
  })

  const a1 = makeClient()
  const a2 = makeClient()
  const b1 = makeClient()
  const offA1 = hub.subscribe('sid-a', a1.req, a1.res, { sid: 'sid-a', status: 'ready' })
  const offA2 = hub.subscribe('sid-a', a2.req, a2.res, { sid: 'sid-a', status: 'ready' })
  const offB1 = hub.subscribe('sid-b', b1.req, b1.res, { sid: 'sid-b', status: 'idle' })

  assert.equal(a1.res.head.status, 200)
  assert.equal(a1.res.head.headers['Content-Type'], 'text/event-stream; charset=utf-8')
  assert.deepEqual(a1.events(), [{ event: 'state', data: { sid: 'sid-a', status: 'ready' } }])
  assert.deepEqual(b1.events(), [{ event: 'state', data: { sid: 'sid-b', status: 'idle' } }])
  assert.equal(hub.size(), 3)
  assert.equal(hub.has('sid-a'), true)
  assert.deepEqual(hub.sessions(), ['sid-a', 'sid-b'])

  // One shared 3500ms timer per sid, each unref'd.
  assert.equal(clock.timers.length, 2)
  assert.deepEqual(clock.timers.map(h => h.ms), [3500, 3500])
  assert.deepEqual(clock.timers.map(h => h.unrefCount), [1, 1])

  // Single heartbeat snapshot constructed once per sid and broadcast to all subscribers of that sid.
  clock.advance(3500)
  assert.deepEqual(heartbeatCalls, ['sid-a', 'sid-b'])
  assert.deepEqual(a1.events().at(-1), { event: 'ping', data: { sid: 'sid-a', seq: 1 } })
  assert.deepEqual(a2.events().at(-1), { event: 'ping', data: { sid: 'sid-a', seq: 1 } })
  assert.deepEqual(b1.events().at(-1), { event: 'ping', data: { sid: 'sid-b', seq: 2 } })

  // Cross-session isolation on emitSession and per-session payloads on emitAll.
  hub.emitSession('sid-a', { sid: 'sid-a', status: 'generating' })
  assert.deepEqual(a1.events().at(-1), { event: 'state', data: { sid: 'sid-a', status: 'generating' } })
  assert.deepEqual(a2.events().at(-1), { event: 'state', data: { sid: 'sid-a', status: 'generating' } })
  assert.equal(b1.events().length, 2)

  hub.emitAll(sid => ({ sid, all: true }))
  assert.deepEqual(a1.events().at(-1), { event: 'state', data: { sid: 'sid-a', all: true } })
  assert.deepEqual(b1.events().at(-1), { event: 'state', data: { sid: 'sid-b', all: true } })

  // Removing one subscriber keeps sid-a timer alive and does not trigger onEmpty.
  offA1()
  assert.equal(hub.size(), 2)
  assert.equal(hub.has('sid-a'), true)
  assert.deepEqual(emptied, [])
  assert.equal(clock.activeTimers().length, 2)

  // Removing last subscriber clears sid-a timer and triggers onEmpty once.
  offA2()
  assert.equal(hub.size(), 1)
  assert.equal(hub.has('sid-a'), false)
  assert.deepEqual(emptied, ['sid-a'])
  assert.equal(clock.activeTimers().length, 1)

  offB1()
  assert.equal(hub.size(), 0)
  assert.deepEqual(emptied, ['sid-a', 'sid-b'])
  assert.equal(clock.activeTimers().length, 0)
})

test('duplicate cleanup, stale connections, failed writes, closeAll, and late callbacks never affect new connections', (t) => {
  const clock = installFakeClock(t)
  const emptied = []
  const heartbeatCalls = []
  const hub = createEventHub({
    onEmpty: sid => emptied.push(sid),
    onHeartbeat: (sid) => {
      heartbeatCalls.push(sid)
      return { sid, n: heartbeatCalls.length }
    },
  })

  // Failed initial write cleans up without leaking a timer.
  const badInit = makeClient({ failWrite: true })
  const offBadInit = hub.subscribe('sid-fail', badInit.req, badInit.res, { init: true })
  assert.equal(hub.has('sid-fail'), false)
  assert.equal(clock.timers.length, 0)
  assert.deepEqual(emptied, ['sid-fail'])
  offBadInit()
  badInit.res.emit('close')
  assert.deepEqual(emptied, ['sid-fail'])

  // Duplicate cleanup + stale connection events cannot affect a replacement connection on the same sid.
  const oldC = makeClient()
  const offOld = hub.subscribe('sid-1', oldC.req, oldC.res, { gen: 1 })
  const oldTimer = clock.timers.at(-1)
  offOld()
  offOld()
  oldC.req.emit('aborted')
  oldC.res.emit('close')
  oldC.res.emit('error')
  assert.deepEqual(emptied, ['sid-fail', 'sid-1'])
  assert.equal(oldTimer.cleared, true)

  const newC = makeClient()
  hub.subscribe('sid-1', newC.req, newC.res, { gen: 2 })
  assert.equal(hub.size(), 1)
  assert.equal(clock.activeTimers().length, 1)

  // Stale cleanup events and late timer callback from old room must be no-ops.
  offOld()
  oldC.req.emit('aborted')
  oldC.res.emit('close')
  oldC.res.emit('error')
  oldTimer.fn()
  assert.equal(heartbeatCalls.length, 0)
  assert.equal(newC.events().length, 1)
  assert.equal(hub.has('sid-1'), true)
  assert.equal(clock.activeTimers().length, 1)

  // Failed write during heartbeat removes only the broken client while sibling stays healthy.
  const flaky = makeClient({ failAfter: 1 })
  hub.subscribe('sid-1', flaky.req, flaky.res, { gen: 2 })
  assert.equal(hub.size(), 2)
  clock.advance(3500)
  assert.equal(hub.size(), 1)
  assert.equal(hub.has('sid-1'), true)
  assert.deepEqual(newC.events().at(-1), { event: 'ping', data: { sid: 'sid-1', n: 1 } })
  assert.equal(clock.activeTimers().length, 1)

  // closeAll clears timers, ends responses, and survives re-entrant subscribe in onEmpty + close on end().
  const closingC = makeClient({ emitCloseOnEnd: true })
  const replacement = makeClient()
  let reSubscribed = false
  const hub2 = createEventHub({
    onEmpty: (sid) => {
      if (sid === 'sid-re' && !reSubscribed) {
        reSubscribed = true
        hub2.subscribe('sid-re', replacement.req, replacement.res, { reborn: true })
      }
    },
    onHeartbeat: sid => ({ sid, alive: true }),
  })
  hub2.subscribe('sid-re', closingC.req, closingC.res, { reborn: false })
  const closingTimer = clock.timers.at(-1)
  hub2.closeAll()

  assert.equal(closingC.res.writableEnded, true)
  assert.equal(closingTimer.cleared, true)
  assert.equal(hub2.has('sid-re'), true)
  assert.equal(hub2.size(), 1)
  assert.equal(replacement.res.writableEnded, false)

  // Late callback from closed room must not affect replacement.
  closingTimer.fn()
  assert.equal(replacement.events().length, 1)
  clock.advance(3500)
  assert.deepEqual(replacement.events().at(-1), { event: 'ping', data: { sid: 'sid-re', alive: true } })

  hub.closeAll()
  hub2.closeAll()
  assert.equal(clock.activeTimers().length, 0)
})

test('ping snapshot self-heals missed revocation and privacy changes across shared subscribers', (t) => {
  const clock = installFakeClock(t, 1_700_000_005_000)
  const store = new Map([
    ['sid-a', { status: 'ready', suggestion: 'next prompt', privateSession: false }],
    ['sid-b', { status: 'ready', suggestion: 'keep me', privateSession: false }],
  ])
  const reads = []
  const hub = createEventHub({
    onHeartbeat: (sid) => {
      reads.push(sid)
      return { ...store.get(sid) }
    },
  })

  const a1 = makeClient()
  const a2 = makeClient()
  const b1 = makeClient()
  hub.subscribe('sid-a', a1.req, a1.res, store.get('sid-a'))
  hub.subscribe('sid-a', a2.req, a2.res, store.get('sid-a'))
  hub.subscribe('sid-b', b1.req, b1.res, store.get('sid-b'))

  // Missed revocation: state clears without emitSession; next 3500ms ping self-heals both subscribers in one snapshot.
  store.set('sid-a', { status: 'idle', suggestion: null, privateSession: false })
  clock.advance(3500)
  assert.deepEqual(reads, ['sid-a', 'sid-b'])
  assert.deepEqual(a1.events().at(-1), { event: 'ping', data: { status: 'idle', suggestion: null, privateSession: false } })
  assert.deepEqual(a2.events().at(-1), { event: 'ping', data: { status: 'idle', suggestion: null, privateSession: false } })
  assert.deepEqual(b1.events().at(-1), { event: 'ping', data: { status: 'ready', suggestion: 'keep me', privateSession: false } })

  // Privacy toggle: sid-a becomes private without emitSession; next 3500ms ping self-heals both subscribers.
  store.set('sid-a', { status: 'idle', suggestion: null, privateSession: true })
  clock.advance(3500)
  assert.deepEqual(reads, ['sid-a', 'sid-b', 'sid-a', 'sid-b'])
  assert.deepEqual(a1.events().at(-1), { event: 'ping', data: { status: 'idle', suggestion: null, privateSession: true } })
  assert.deepEqual(a2.events().at(-1), { event: 'ping', data: { status: 'idle', suggestion: null, privateSession: true } })
  assert.deepEqual(b1.events().at(-1), { event: 'ping', data: { status: 'ready', suggestion: 'keep me', privateSession: false } })

  hub.closeAll()

  // Fallback timestamp when onHeartbeat is omitted.
  const plainHub = createEventHub()
  const c = makeClient()
  plainHub.subscribe('sid-ts', c.req, c.res, { ok: true })
  clock.advance(3500)
  assert.deepEqual(c.events().at(-1), { event: 'ping', data: 1_700_000_015_500 })
  plainHub.closeAll()
})
