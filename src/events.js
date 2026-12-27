/**
 * Lightweight Server-Sent Events (SSE) hub for pushing suggestion and settings
 * updates to mounted clients with zero polling delay.
 */

export function createEventHub({ heartbeatMs = 3500, onEmpty, onHeartbeat } = {}) {
  /** @type {Map<string, Set<{res:any,timer:any}>>} */
  const subscribers = new Map()

  function safeWrite(res, chunk) {
    try {
      if (res.writableEnded || res.destroyed) return false
      res.write(chunk)
      return true
    } catch {
      return false
    }
  }

  function remove(sid, entry) {
    if (entry.timer) { clearInterval(entry.timer); entry.timer = null }
    const set = subscribers.get(sid)
    if (set) {
      set.delete(entry)
      if (!set.size) {
        subscribers.delete(sid)
        onEmpty?.(sid)
      }
    }
  }

  function subscribe(sid, req, res, initialPayload) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    })
    const entry = { res, timer: null }
    let set = subscribers.get(sid)
    if (!set) {
      set = new Set()
      subscribers.set(sid, set)
    }
    set.add(entry)
    const cleanup = () => remove(sid, entry)
    if (typeof req?.on === 'function') {
      req.on('aborted', cleanup)
    }
    if (typeof res?.on === 'function') {
      res.on('close', cleanup)
      res.on('error', cleanup)
    }
    if (!safeWrite(res, `event: state\ndata: ${JSON.stringify(initialPayload)}\n\n`)) {
      cleanup()
      return cleanup
    }
    entry.timer = setInterval(() => {
      const state = onHeartbeat?.(sid)
      if (!safeWrite(res, `event: ping\ndata: ${JSON.stringify(state ?? Date.now())}\n\n`)) cleanup()
    }, heartbeatMs)
    if (typeof entry.timer.unref === 'function') entry.timer.unref()
    return cleanup
  }

  function emitSession(sid, payload) {
    const set = subscribers.get(sid)
    if (!set || !set.size) return
    const frame = `event: state\ndata: ${JSON.stringify(payload)}\n\n`
    for (const entry of [...set]) {
      if (!safeWrite(entry.res, frame)) remove(sid, entry)
    }
  }

  function emitAll(payloadForSession) {
    for (const [sid, set] of [...subscribers]) {
      const payload = payloadForSession(sid)
      const frame = `event: state\ndata: ${JSON.stringify(payload)}\n\n`
      for (const entry of [...set]) {
        if (!safeWrite(entry.res, frame)) remove(sid, entry)
      }
    }
  }

  function size() {
    let total = 0
    for (const set of subscribers.values()) total += set.size
    return total
  }

  function closeAll() {
    for (const [sid, set] of [...subscribers]) {
      for (const entry of [...set]) {
        remove(sid, entry)
        try { if (!entry.res.writableEnded) entry.res.end() } catch { /* ignore */ }
      }
    }
    subscribers.clear()
  }

  return { has: sid => subscribers.has(sid), sessions: () => [...subscribers.keys()], subscribe, emitSession, emitAll, size, closeAll }
}
