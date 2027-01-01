// Each mounted composer owns one connection. Read state lazily after awaits.
export function subscribeSession({
  sid, eligible, state, pollOwners, API, MAX_AGE_MS, POLL_MS, clear, applyPayload, interrupted,
}) {
  const owner = {}
  pollOwners.set(sid, owner)
  const active = () => pollOwners.get(sid) === owner && state.enabled
  const isHidden = () => typeof document !== 'undefined' && document.hidden === true
  let timer = null
  let ctrl = null
  let es = null
  let watchdog = null
  let sseRetryAt = 0
  let sseBackoffMs = 5000
  const POLL_BACKOFF_MAX_MS = 10000
  let pollBackoffMs = POLL_MS
  const resetPollBackoff = () => { pollBackoffMs = POLL_MS }
  const nextPollBackoff = () => {
    const delay = pollBackoffMs
    pollBackoffMs = Math.min(POLL_BACKOFF_MAX_MS, pollBackoffMs * 2)
    return delay
  }
  const noteSseFailure = () => {
    sseRetryAt = Date.now() + sseBackoffMs
    sseBackoffMs = Math.min(60000, Math.round(sseBackoffMs * 1.5))
  }
  const closeSse = () => {
    clearTimeout(watchdog)
    if (!es) return
    const old = es
    es = null
    try { old.close() } catch { /* ignore */ }
  }
  owner.pause = () => {
    closeSse()
    if (timer) { clearTimeout(timer); timer = null }
    ctrl?.abort()
    ctrl = null
  }
  const schedule = (ms) => {
    if (!active() || isHidden() || es) return
    const delay = sseRetryAt > Date.now() ? Math.min(ms, sseRetryAt - Date.now()) : ms
    if (timer) clearTimeout(timer)
    timer = setTimeout(tick, Math.max(0, delay))
  }
  const tick = async () => {
    timer = null
    if (isHidden() || es || !active()) return
    if (Date.now() >= sseRetryAt && connectSse()) return
    if (state.writing) await state.writing
    if (!active() || isHidden() || es) return
    const generation = state.generation
    ctrl?.abort()
    const request = ctrl = new AbortController()
    const timeout = setTimeout(() => request.abort(), MAX_AGE_MS)
    let nextDelay = POLL_MS
    try {
      if (state.writing) return
      const res = await fetch(API + (eligible ? '/suggestion' : '/session-state') + '?sessionId=' + encodeURIComponent(sid), { cache: 'no-store', signal: request.signal })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const j = await res.json()
      if (!active() || generation !== state.generation || ctrl !== request || isHidden() || request.signal.aborted || es) return
      if (!j?.ok) throw new Error('Invalid session response')
      nextDelay = applyPayload(j)
      resetPollBackoff()
      sseBackoffMs = Math.min(sseBackoffMs, 10000)
    } catch {
      // Do not leave last round's text actionable while disconnected.
      if (ctrl === request && active() && generation === state.generation && !es) {
        interrupted()
        clear()
        if (!isHidden()) nextDelay = nextPollBackoff()
      }
    } finally {
      clearTimeout(timeout)
      if (ctrl === request) schedule(nextDelay)
    }
  }
  const connectSse = () => {
    if (!eligible || typeof EventSource !== 'function' || !active() || isHidden()) return false
    closeSse()
    if (timer) { clearTimeout(timer); timer = null }
    try {
      const stream = new EventSource(API + '/events?sessionId=' + encodeURIComponent(sid))
      es = stream
      const arm = () => {
        clearTimeout(watchdog)
        watchdog = setTimeout(onError, MAX_AGE_MS * 2)
      }
      const onState = (ev) => {
        if (!active() || es !== stream || isHidden() || state.writing) return
        try {
          const j = JSON.parse(String(ev?.data || ''))
          if (j?.ok) { sseRetryAt = 0; sseBackoffMs = 5000; resetPollBackoff(); arm(); applyPayload(j) }
        } catch { /* ignore malformed frame */ }
      }
      // Heartbeats carry the authoritative snapshot, never renew a stale ID blindly.
      const onPing = onState
      const onError = () => {
        if (es !== stream) return
        closeSse()
        noteSseFailure()
        if (active()) {
          interrupted()
          clear()
          if (!isHidden()) void tick()
        }
      }
      arm()
      stream.addEventListener('state', onState)
      stream.addEventListener('ping', onPing)
      stream.addEventListener('error', onError)
      return true
    } catch {
      closeSse()
      noteSseFailure()
      return false
    }
  }
  const startTransport = () => {
    if (isHidden()) return
    if (!connectSse()) void tick()
  }
  owner.refresh = (invalidate = false) => {
    if (!active() || isHidden()) return
    if (invalidate) clear()
    sseRetryAt = 0
    if (timer) { clearTimeout(timer); timer = null }
    if (!connectSse()) void tick()
  }
  const onOnline = () => {
    if (!active() || isHidden()) return
    sseRetryAt = 0
    sseBackoffMs = 5000
    resetPollBackoff()
    if (!es) {
      if (timer) { clearTimeout(timer); timer = null }
      startTransport()
    }
  }
  const onVisibility = () => {
    if (!active()) return
    if (isHidden()) {
      owner.pause()
      interrupted()
      clear()
    } else {
      sseBackoffMs = 5000
      if (timer) { clearTimeout(timer); timer = null }
      startTransport()
    }
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibility)
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', onOnline)
  }
  startTransport()
  return () => {
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibility)
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('online', onOnline)
    }
    closeSse()
    if (pollOwners.get(sid) === owner) {
      pollOwners.delete(sid)
      clear(true)
    }
    if (timer) clearTimeout(timer)
    if (ctrl) ctrl.abort()
  }
}
