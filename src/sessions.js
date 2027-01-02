/**
 * Per-session conversation state, history loading, privacy/pause flags,
 * provenance reconciliation and session/event lifecycle handling.
 */

import { createHash } from 'node:crypto'
import { foldedRoute, sessionRoute } from './models.js'
import { errorFields } from './predictor.js'
import {
  analyzeProvenance,
  clampContextTurns,
  compactExchange,
  extractText,
  pickLastExchange,
  pickRecentExchanges,
  pickSessionModel,
  provenanceDetailOf,
  reactionAfterTab,
  trimExchangesToBudget,
} from './provenance.js'
import { localDayKey } from './stats.js'

export function createSessionManager({
  ctx, privacy, preferences, statsStore, eventHub,
  presenceTtlMs, maxStoredExchanges, memoryChars, memoryRounds,
  getEnabled, getPredictOnOpen, getContextTurns, getMemoryEnabled, isDisposed,
  getSettings, getLearningEpoch, learningEnabled, variantKeyFor, getPredictor, warn,
}) {
  const MAX_PAUSED_SESSIONS = 1024
  const states = new Map()
  const pausedSessions = new Set()

  function setPaused(sid, paused) {
    if (paused) {
      if (pausedSessions.has(sid)) pausedSessions.delete(sid)
      else if (pausedSessions.size >= MAX_PAUSED_SESSIONS) {
        const oldest = pausedSessions.values().next().value
        if (oldest !== undefined) pausedSessions.delete(oldest)
      }
      pausedSessions.add(sid)
    } else {
      pausedSessions.delete(sid)
    }
  }
  const presence = new Map()
  // A failed opt-in must still stop this host, even if persistence is unavailable.
  const temporaryPrivate = new Set()
  // A delayed unlock from one window cannot override another window's
  // newer lock. Host restarts are fenced separately by settingsEpoch.
  const privacyRevisions = new Map()

  const isPrivate = sid => temporaryPrivate.has(sid) || privacy.isPrivate(sid)
  const sessionFlags = sid => ({
    paused: pausedSessions.has(sid),
    privateSession: isPrivate(sid),
    privacyRevision: privacyRevisions.get(sid) ?? 0,
    privacyReadError: Boolean(privacy.readError),
    privacyPersistent: privacy.persistent && !temporaryPrivate.has(sid) && !privacy.readError,
    privacyError: Boolean(privacy.readError || temporaryPrivate.has(sid)),
  })

  function sessionIdOf(session) {
    return session?.id ?? session?.header?.id ?? null
  }

  function newState() {
    return {
      exchanges: [], currentUser: '', currentAssistant: '', currentProvenance: 'typed',
      currentProvenanceDetail: null,
      acceptedChoice: null, learningEpoch: null, usedStyle: false, offeredText: null,
      abstained: false,
      outcome: null, outcomeAt: 0, lastLatencyMs: null,
      pendingChoice: null,
      lastEvent: '', lastEventAt: 0,
      firstUntil: 0, firstTurn: false,
      completed: false, initialized: false, historyLoading: false, historyRetryAfter: 0, historyWarned: false, epoch: 0,
      sessionModel: null, foldedModel: null, resolved: null,
      suggestion: null, status: 'idle', error: null,
      token: null, abort: null, timer: null, triedKey: '',
    }
  }

  function stateOf(sid) {
    let st = states.get(sid)
    if (!st) {
      if (states.size >= 256) {
        let victimKey = null
        let victimAt = Infinity
        let pausedVictimKey = null
        let pausedVictimAt = Infinity
        let sseVictimKey = null
        let sseVictimAt = Infinity
        let genVictimKey = null
        let genVictimAt = Infinity
        for (const [key, old] of states) {
          if (key === sid) continue
          const at = Number(old.lastEventAt) || 0
          if (old.status === 'generating') {
            if (at < genVictimAt) { genVictimAt = at; genVictimKey = key }
          } else if (!eventHub.has(key)) {
            if (!pausedSessions.has(key)) {
              if (at < victimAt) { victimAt = at; victimKey = key }
            } else if (at < pausedVictimAt) {
              pausedVictimAt = at; pausedVictimKey = key
            }
          } else if (at < sseVictimAt) {
            sseVictimAt = at; sseVictimKey = key
          }
        }
        const evictKey = victimKey ?? pausedVictimKey ?? sseVictimKey ?? genVictimKey
        if (evictKey !== null) {
          const evicted = states.get(evictKey)
          if (evicted?.status === 'generating') cancelPending(evicted)
          states.delete(evictKey)
          presence.delete(evictKey)
          if (!isPrivate(evictKey)) privacyRevisions.delete(evictKey)
        }
      }
      st = newState()
      // Once private, the host log may contain a protected interval. Only
      // accept complete live turns after the boundary, including on restart.
      st.liveOnly = privacy.excludesHistory(sid)
      st.initialized = st.liveOnly
      states.set(sid, st)
    }
    return st
  }

  function touchPresence(sid) {
    if (!getEnabled() || !sid) return
    const now = Date.now()
    if (presence.size >= 256) {
      for (const [key, at] of presence) if (now - at >= presenceTtlMs) presence.delete(key)
      while (presence.size >= 256 && !presence.has(sid)) {
        const oldest = presence.keys().next().value
        if (oldest === undefined) break
        presence.delete(oldest)
      }
    }
    presence.set(sid, now)
  }

  function isPresent(sid) {
    if (eventHub.has(sid)) return true
    const at = presence.get(sid)
    return typeof at === 'number' && Date.now() - at < presenceTtlMs
  }

  function suggestionPayloadFor(sid) {
    const st = states.get(sid)
    return {
      ok: true,
      ...getSettings(),
      ...sessionFlags(sid),
      timingId: ['generating', 'ready'].includes(st?.status) ? st.timing?.id : undefined,
      status: st?.status || 'idle',
      suggestion: st?.suggestion || null,
      ...errorFields(st?.error),
      abstained: Boolean(st?.abstained),
      outcome: st?.outcome || null,
    }
  }

  function cancelPending(st) {
    if (st.timer) { clearTimeout(st.timer); st.timer = null }
    if (st.abort) { try { st.abort.abort() } catch { /* ignore */ } st.abort = null }
    st.token = null
    if (st.status === 'generating') st.status = 'idle'
  }

  function clearAll(onlyStyled = false) {
    for (const st of states.values()) {
      if (onlyStyled && !st.usedStyle) continue
      cancelPending(st)
      st.suggestion = null
      st.status = 'idle'
      st.error = null
      st.firstUntil = 0
      // Do not spend another call on the same turn when clearing a profile.
      if (!onlyStyled) st.triedKey = ''
      st.usedStyle = false
      st.resolved = null
      st.abstained = false
      st.outcome = null
      st.outcomeAt = 0
      st.lastLatencyMs = null
      const pending = st.pendingChoice
      if (pending && !pending.resolved) {
        pending.resolved = true
        if (!pending.accepted && pending.statsEpoch === statsStore.epoch) {
          statsStore.recordDropped(pending.variantKey, pending.day, pending.group)
        }
      }
      st.pendingChoice = null
    }
  }

  function keyFor(st) {
    const keep = clampContextTurns(getContextTurns())
    const mem = getMemoryEnabled() ? 'memory' : 'plain'
    const list = Array.isArray(st.exchanges) ? st.exchanges : []
    const len = list.length
    const last = list[len - 1]
    const cached = st._keyCache
    if (cached && cached.exchanges === list && cached.len === len && cached.last === last &&
        cached.epoch === st.epoch && cached.keep === keep && cached.mem === mem &&
        cached.memoryChars === memoryChars && cached.memoryRounds === memoryRounds) {
      return cached.hash
    }
    const picked = list.slice(-keep)
    const meta = [String(keep), mem, String(memoryChars), String(memoryRounds)].join('\u0000')
    const raw = meta + '\u0000' + picked.map((ex) => (ex.provenance || '') + '\u0001' + ex.user + '\u0001' + ex.assistant).join('\u0002')
    const hash = createHash('sha256').update(raw).digest('hex')
    st._keyCache = { exchanges: list, len, last, epoch: st.epoch, keep, mem, memoryChars, memoryRounds, hash }
    return hash
  }

  async function readSessionEvents(sid) {
    const lookup = (serviceName) => {
      try {
        if (typeof ctx.get === 'function') return ctx.get(serviceName)
        return ctx[serviceName]
      } catch { return undefined }
    }
    const sessionsService = lookup('sessions')
    const live = sessionsService && typeof sessionsService.get === 'function' ? sessionsService.get(sid) : undefined
    if (live && typeof live.readEvents === 'function') {
      const events = await live.readEvents()
      return { events: Array.isArray(events) ? events : [], route: foldedRoute(live) }
    }
    const query = lookup('sessionQuery')
    if (query && typeof query.readSession === 'function') {
      const snapshot = await query.readSession(sid)
      return {
        events: Array.isArray(snapshot?.events) ? snapshot.events : [],
        route: foldedRoute(snapshot?.session) ?? foldedRoute(live),
      }
    }
    return null
  }

  const HISTORY_TIMEOUT_MS = 10000
  const HISTORY_RETRY_COOLDOWN_MS = 15000

  function ensureHistory(sid, st) {
    if (st.initialized || st.historyLoading || isDisposed() || privacy.excludesHistory(sid)) return
    if (st.historyRetryAfter && Date.now() < st.historyRetryAfter) return
    st.historyLoading = true
    const epoch = st.epoch
    let timer = null
    Promise.resolve()
      .then(() => {
        if (!isDisposed() && getEnabled() && getPredictOnOpen() && states.get(sid) === st &&
            st.epoch === epoch && !isPrivate(sid)) {
          return Promise.race([
            readSessionEvents(sid),
            new Promise((_resolve, reject) => {
              timer = setTimeout(() => reject(new Error('HISTORY_TIMEOUT')), HISTORY_TIMEOUT_MS)
              if (typeof timer.unref === 'function') timer.unref()
            }),
          ])
        }
      })
      .then((history) => {
        if (isDisposed() || st.epoch !== epoch || states.get(sid) !== st || !getEnabled() || !getPredictOnOpen()) return
        st.historyRetryAfter = 0
        st.historyWarned = false
        st.initialized = true
        if (history) {
          const { events, route } = history
          const hx = pickLastExchange(events)
          const recent = pickRecentExchanges(events, maxStoredExchanges)
          st.exchanges = trimExchangesToBudget(recent.map(ex => compactExchange(ex)))
          st.currentUser = ''
          st.currentAssistant = ''
          st.completed = Boolean(hx.completed && hx.user && hx.assistant && recent.length)
          const recordedModel = pickSessionModel(events)
          if (recordedModel && !st.sessionModel) st.sessionModel = recordedModel
          st.foldedModel = route
          if (recent.length) {
            st.lastEvent = 'history'
            st.lastEventAt = Date.now()
          }
        }
        getPredictor().maybeGenerate(sid, st)
      })
      .catch(() => {
        if (isDisposed() || st.epoch !== epoch || states.get(sid) !== st || !getEnabled() || !getPredictOnOpen()) return
        st.historyRetryAfter = Date.now() + HISTORY_RETRY_COOLDOWN_MS
        if (!st.historyWarned) {
          st.historyWarned = true
          warn('history read failed', { code: 'READ_FAILED' })
        }
      })
      .finally(() => {
        if (timer) clearTimeout(timer)
        st.historyLoading = false
      })
  }

  function retryPendingHistory(sid) {
    if (isDisposed() || !getEnabled() || !getPredictOnOpen() || isPrivate(sid)) return
    const st = states.get(sid)
    if (!st || st.initialized || st.historyLoading) return
    if (!st.historyRetryAfter || Date.now() >= st.historyRetryAfter) ensureHistory(sid, st)
  }

  function syncSession(sid) {
    if (!getEnabled() || isPrivate(sid)) return
    if (!getPredictOnOpen()) {
      // The first live reply can finish before the composer gets a session ID.
      const pending = states.get(sid)
      if (pending?.firstUntil > Date.now()) getPredictor().maybeGenerate(sid, pending)
      return
    }
    const st = stateOf(sid)
    if (st.initialized) getPredictor().maybeGenerate(sid, st)
    else ensureHistory(sid, st)
  }

  function markShown(pending) {
    if (pending.shown || pending.statsEpoch !== statsStore.epoch) return
    pending.shown = true
    if (!pending.timing.first) {
      pending.timing.first = 'onTime'
      statsStore.mark(pending.variantKey, pending.day, 'onTime', null, pending.group)
    }
    statsStore.mark(pending.variantKey, pending.day, 'shown', Date.now() - pending.startedAt, pending.group)
  }

  function learnChoice(choice, kind, result) {
    if (choice.sampleEpoch !== getLearningEpoch() || !learningEnabled()) return
    preferences.feedback({
      length: choice.length, kind, retainedChars: result?.retainedChars ?? 0, measured: result?.measured !== false,
    })
  }

  function dismissChoice(pending) {
    if (!pending || pending.resolved) return
    pending.dismissed = true
    if (pending.accepted) return
    markShown(pending)
    learnChoice(pending, 'ignored')
    pending.resolved = true
    if (pending.statsEpoch === statsStore.epoch) statsStore.recordChoice('ignored', 0, pending.variantKey, pending.day, pending.group)
  }

  function classifyUserText(st, text) {
    const accepted = st.acceptedChoice
    st.acceptedChoice = null
    const offered = st.offeredText
    st.offeredText = null
    const epoch = getLearningEpoch()
    if (!accepted && offered && st.learningEpoch === epoch) {
      const overlap = analyzeProvenance(text, offered)
      if (overlap.measured === false || overlap.retainedChars > 0 || text.includes(offered)) {
        // Ambiguous attribution is neither an ignored sample nor evidence
        // of the user's phrasing. Do not infer consent or a Tab action.
        st.learningEpoch = null
      }
    }
    const result = analyzeProvenance(text, accepted ? accepted.text : null)
    const reaction = reactionAfterTab(text, accepted?.text)
    const pending = st.pendingChoice
    if (pending && !pending.resolved) {
      pending.resolved = true
      const isAcceptedOne = Boolean(accepted) && pending.suggestionId === accepted.suggestionId
      if (!isAcceptedOne && pending.shown && st.learningEpoch === epoch) learnChoice(pending, 'ignored')
      if (!isAcceptedOne && pending.statsEpoch === statsStore.epoch) {
        if (pending.shown) statsStore.recordChoice('ignored', 0, pending.variantKey, pending.day, pending.group)
        else statsStore.mark(pending.variantKey, pending.day, 'unseen', null, pending.group)
      }
    }
    if (accepted && st.learningEpoch === epoch) {
      learnChoice(accepted, result.kind === 'accepted' ? 'unchanged' : 'edited', result)
    }
    if (accepted && accepted.statsEpoch === statsStore.epoch) {
      const variant = accepted.variantKey || variantKeyFor()
      const day = accepted.day || localDayKey(accepted.at || Date.now())
      statsStore.recordChoice(result.kind === 'accepted' ? 'unchanged' : 'edited',
        result.retainedChars, variant, day, accepted.group, Array.from(accepted.text).length,
        result.measured !== false)
    }
    return reaction ? { kind: 'reaction', text: reaction } : result
  }

  function onSessionEvent(session, event) {
    if (isDisposed() || !event || typeof event.type !== 'string') return
    const sid = sessionIdOf(session)
    if (!sid || isPrivate(sid)) return
    if (!getEnabled() && !['model/selection', 'request/header'].includes(event.type)) return
    const st = stateOf(sid)
    // Never attach the tail of a private turn to the first public exchange.
    if (st.liveOnly && !st.liveTurn && ['user/message', 'assistant/message', 'turn/end'].includes(event.type)) return
    if (['turn/start', 'user/message', 'assistant/message', 'turn/end'].includes(event.type)) {
      st.initialized = true
      st.epoch += 1
    }
    st.lastEvent = event.type
    st.lastEventAt = Date.now()
    if (event.type === 'model/selection' || event.type === 'request/header') {
      st.sessionModel = sessionRoute(event.type === 'model/selection' ? event.data : event.data?.header?.config)
      st.foldedModel = null
    }

    switch (event.type) {
      case 'turn/start': {
        st.liveTurn = true
        st.learningEpoch = learningEnabled() && !pausedSessions.has(sid) ? getLearningEpoch() : null
        st.usedStyle = false
        st.firstUntil = 0
        st.firstTurn = !st.exchanges.length && !(event.data?.turn > 1)
        cancelPending(st)
        st.currentUser = ''
        st.currentAssistant = ''
        st.currentProvenance = 'typed'
        st.currentProvenanceDetail = null
        st.suggestion = null
        st.error = null
        st.status = 'idle'
        st.triedKey = ''
        st.completed = false
        st.abstained = false
        st.outcome = null
        st.outcomeAt = 0
        st.lastLatencyMs = null
        eventHub.emitSession(sid, suggestionPayloadFor(sid))
        break
      }
      case 'user/message': {
        const data = event.data
        if (data && data.source && data.source.kind === 'user') {
          const text = extractText(data.content)
          if (text) {
            const result = classifyUserText(st, text)
            st.currentProvenance = result.kind
            st.currentProvenanceDetail = provenanceDetailOf(result)
            st.currentUser = result.kind === 'reaction' ? result.text : text
            st.currentAssistant = ''
            st.completed = false
          }
        }
        break
      }
      case 'assistant/message': {
        const text = extractText(event.data?.message?.content)
        if (text) st.currentAssistant = text
        break
      }
      case 'turn/end': {
        st.liveTurn = false
        if (event.data?.reason?.kind === 'completed' && st.currentUser && st.currentAssistant) {
          // A hot-loaded plugin may have missed the only header event. Never
          // let an older folded header override a newer explicit selection.
          st.foldedModel = st.sessionModel ? null : foldedRoute(session)
          if (st.learningEpoch === getLearningEpoch() && learningEnabled() &&
              !pausedSessions.has(sid) && st.currentProvenance === 'typed') {
            preferences.observe(st.currentUser)
          }
          const detail = st.currentProvenanceDetail
          const assistant = st.currentProvenance === 'reaction' ? '（略）' : st.currentAssistant
          const exchange = { user: st.currentUser, assistant, provenance: st.currentProvenance }
          if (detail) exchange.provenanceDetail = detail
          st.firstTurn = st.firstTurn && !(event.data?.turn > 1) && !st.exchanges.length
          if (st.firstTurn && !isPresent(sid)) st.firstUntil = Date.now() + presenceTtlMs
          st.exchanges.push(compactExchange(exchange))
          while (st.exchanges.length > maxStoredExchanges) st.exchanges.shift()
          st.exchanges = trimExchangesToBudget(st.exchanges)
          st.completed = true
        } else {
          st.completed = false
        }
        st.currentUser = ''
        st.currentAssistant = ''
        st.currentProvenance = 'typed'
        st.currentProvenanceDetail = null
        st.learningEpoch = null
        if (st.completed) getPredictor().maybeGenerate(sid, st)
        break
      }
      default:
        break
    }
  }

  function dispose() {
    for (const st of states.values()) cancelPending(st)
    states.clear()
    presence.clear()
  }

  return {
    states, pausedSessions, setPaused, presence, temporaryPrivate, privacyRevisions,
    isPrivate, sessionFlags, newState, stateOf, touchPresence, isPresent,
    suggestionPayloadFor, cancelPending, clearAll, keyFor, ensureHistory, retryPendingHistory, syncSession,
    markShown, learnChoice, dismissChoice, onSessionEvent, dispose,
  }
}
