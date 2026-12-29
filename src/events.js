/**
 * Lightweight Server-Sent Events (SSE) hub for pushing suggestion and settings
 * updates to mounted clients with zero polling delay.
 */

export function createEventHub({ heartbeatMs = 3500, onEmpty, onHeartbeat } = {}) {
  /** @type {Map<string, {entries:Set<{res:any}>,timer:any}>} */
  const sessions = new Map()
  const frame = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`

  function safeWrite(res, chunk) {
    try {
      if (res.writableEnded || res.destroyed) return false
      res.write(chunk)
      return true
    } catch {
      return false
    }
  }

  function clearTimer(room) {
    if (!room.timer) return
    clearInterval(room.timer)
    room.timer = null
  }

  function remove(sid, room, entry) {
    if (!room.entries.delete(entry)) return
    if (!room.entries.size) {
      clearTimer(room)
      if (sessions.get(sid) === room) {
        sessions.delete(sid)
        onEmpty?.(sid)
      }
    }
  }

  function broadcast(sid, room, chunk) {
    for (const entry of [...room.entries]) {
      if (sessions.get(sid) !== room) break
      if (!room.entries.has(entry)) continue
      if (!safeWrite(entry.res, chunk)) remove(sid, room, entry)
    }
  }

  function tick(sid, room) {
    if (sessions.get(sid) !== room || !room.entries.size) return
    const state = onHeartbeat?.(sid)
    if (sessions.get(sid) !== room || !room.entries.size) return
    broadcast(sid, room, frame('ping', state ?? Date.now()))
  }

  function subscribe(sid, req, res, initialPayload) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    })
    const entry = { res }
    let room = sessions.get(sid)
    if (!room) {
      room = { entries: new Set(), timer: null }
      sessions.set(sid, room)
    }
    room.entries.add(entry)
    const cleanup = () => remove(sid, room, entry)
    if (typeof req?.on === 'function') req.on('aborted', cleanup)
    if (typeof res?.on === 'function') {
      res.on('close', cleanup)
      res.on('error', cleanup)
    }
    if (!safeWrite(res, frame('state', initialPayload))) {
      cleanup()
      return cleanup
    }
    if (sessions.get(sid) === room && room.entries.has(entry) && !room.timer) {
      room.timer = setInterval(() => tick(sid, room), heartbeatMs)
      if (typeof room.timer?.unref === 'function') room.timer.unref()
    }
    return cleanup
  }

  function emitSession(sid, payload) {
    const room = sessions.get(sid)
    if (!room || !room.entries.size) return
    broadcast(sid, room, frame('state', payload))
  }

  function emitAll(payloadForSession) {
    for (const [sid, room] of [...sessions]) {
      if (sessions.get(sid) !== room || !room.entries.size) continue
      const payload = payloadForSession(sid)
      if (sessions.get(sid) !== room || !room.entries.size) continue
      broadcast(sid, room, frame('state', payload))
    }
  }

  function size() {
    let total = 0
    for (const room of sessions.values()) total += room.entries.size
    return total
  }

  function closeAll() {
    for (const [sid, room] of [...sessions]) {
      clearTimer(room)
      const entries = [...room.entries]
      room.entries.clear()
      if (sessions.get(sid) === room) {
        sessions.delete(sid)
        onEmpty?.(sid)
      }
      for (const entry of entries) {
        try { if (!entry.res.writableEnded) entry.res.end() } catch { /* ignore */ }
      }
    }
  }

  return { has: sid => sessions.has(sid), sessions: () => [...sessions.keys()], subscribe, emitSession, emitAll, size, closeAll }
}
