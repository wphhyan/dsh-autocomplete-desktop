/**
 * Host half of dsh-autocomplete-desktop.
 *
 * Watches committed session events. After a completed assistant turn in a
 * session whose composer is visible (via SSE or polling from the Client half),
 * asks a bounded helper LLM call for one prediction of the user's next message
 * and keeps it in memory, keyed by session. The Client half receives updates
 * over same-origin SSE (with adaptive polling fallback) and renders ghost text.
 *
 * Nothing here is appended to the session log; the suggestion is throwaway
 * unless the user accepts it. Zero external runtime dependencies: Node builtins only.
 */

import { createHash, randomUUID } from 'node:crypto'
import { createConfigStore, DEFAULTS, predictionPlan } from './src/config.js'
import {
  CONTEXT_TURNS_MAX,
  CONTEXT_TURNS_MIN,
  formatVariantKey,
  REASONING_EFFORTS,
} from './src/contract.js'
import { createPreferences } from './src/preferences.js'
import { createPrivateSessions } from './src/private-sessions.js'
import { createEventHub } from './src/events.js'
import { createFxRate } from './src/fx.js'
import { createModelResolver, foldedRoute, sessionRoute } from './src/models.js'
import { conditionalJson, createRouter, readJsonBody, sendJson } from './src/http.js'
import { registerCatalogRoutes } from './src/catalog-routes.js'
import { createPriceReference } from './src/pricing.js'
import {
  buildPredictionInput,
  classifyPrediction,
  cleanSuggestion,
  conflictsWithIntent,
  detectPrimaryLanguage,
  echoesAcceptedFrame,
  handsFloorToPredictor,
  isUnconfirmedApproval,
  parsePrediction,
  predictionPrompt,
  PROMPT_VERSION,
} from './src/prompt.js'
import {
  analyzeProvenance,
  clampContextTurns,
  compactExchange,
  extractText,
  isValidContextTurns,
  pickLastExchange,
  pickRecentExchanges,
  pickSessionModel,
  provenanceDetailOf,
  reactionAfterTab,
  trimExchangesToBudget,
} from './src/provenance.js'
import { createStatsStore, localDayKey } from './src/stats.js'

export {
  analyzeProvenance,
  clampContextTurns,
  cleanSuggestion,
  detectPrimaryLanguage,
  parsePrediction,
  pickLastExchange,
  pickRecentExchanges,
  pickSessionModel,
  PROMPT_VERSION,
}

// Short predictions default to the cheapest declared reasoning effort; a user-
// selected effort is honored only when the model advertises it, otherwise the
// low-cost default applies so an unsupported explicit effort never fails the call.
const LOW_EFFORT_RANK = { none: 0, off: 0, minimal: 1, low: 2 }
export function pickPredictionEffort(efforts, preferred = 'auto') {
  if (!Array.isArray(efforts)) return undefined
  if (typeof preferred === 'string' && preferred && preferred !== 'auto') {
    const want = preferred.trim().toLowerCase()
    const match = efforts.find(item => typeof item?.id === 'string' && item.id.trim().toLowerCase() === want)
    if (match) return match.id
  }
  let best
  let rank = Infinity
  for (const item of efforts) {
    const id = item?.id
    if (typeof id !== 'string') continue
    const r = LOW_EFFORT_RANK[id.trim().toLowerCase()]
    if (r !== undefined && r < rank) { rank = r; best = id }
  }
  return best
}

// Provider messages and even their "code" fields can contain request bodies.
// Only these local categories can leave the prediction loop.
function providerErrorCode(err) {
  const failure = err?.failure ?? err
  for (const value of [failure?.code, failure?.status, failure?.statusCode, err?.kind]) {
    if (typeof value !== 'string' && typeof value !== 'number') continue
    const code = String(value).trim().toUpperCase()
    if (['TIMEOUT', 'ETIMEDOUT', '408', '504'].includes(code)) return 'TIMEOUT'
    if (['AUTH', 'AUTH_FAILED', 'MISSING_CREDENTIAL', 'INVALID_API_KEY', 'UNAUTHORIZED', '401', '403'].includes(code)) return 'AUTH_FAILED'
    if (['RATE_LIMIT', 'RATE_LIMITED', 'RATE_LIMIT_EXCEEDED', '429'].includes(code)) return 'RATE_LIMITED'
    if (['ACCOUNT_QUOTA', 'QUOTA_EXCEEDED', 'INSUFFICIENT_QUOTA'].includes(code)) return 'ACCOUNT_QUOTA'
    if (['NO_ADAPTER', 'MODEL_NOT_FOUND', 'MODEL_UNAVAILABLE', '404'].includes(code)) return 'MODEL_UNAVAILABLE'
  }
  return 'PROVIDER_ERROR'
}

function errorFields(error) {
  return {
    error: error?.code ?? null, errorId: error?.id ?? null, errorModel: error?.model ?? null,
    ...(error?.timeout && { timeout: error.timeout }),
  }
}

export const name = 'composer-autocomplete'
export const inject = ['llm', 'webServer']

// Cordis constructs ordinary functions with "new", discarding a returned
// disposer. A non-constructible arrow callback lets it own and run cleanup.
export const apply = (ctx, rawConfig = {}) => {
  const cfg = { ...DEFAULTS, ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}) }
  const maxSuggestionChars = Math.max(10, Math.min(400, Number(cfg.maxSuggestionChars) || DEFAULTS.maxSuggestionChars))
  const maxOutputTokens = Math.max(16, Math.min(1024, Number(cfg.maxOutputTokens) || DEFAULTS.maxOutputTokens))
  const maxInputChars = Math.max(400, Math.min(20000, Number(cfg.maxInputChars) || DEFAULTS.maxInputChars))
  const presenceTtlMs = 15000
  let contextTurns = clampContextTurns(cfg.contextTurns)
  let memoryEnabled = cfg.memory === true
  const memoryChars = Math.max(200, Math.min(8000, Number(cfg.memoryChars) || DEFAULTS.memoryChars))
  const memoryRounds = Math.max(1, Math.min(40, Math.round(Number(cfg.memoryRounds) || DEFAULTS.memoryRounds)))
  const MAX_STORED_EXCHANGES = 40

  let disposed = false
  let enabled = false
  let predictOnOpen = true
  let settingsReady = false
  let settingsRevision = 0
  const settingsEpoch = randomUUID()
  const settings = () => ({
    settingsReady, settingsEpoch, settingsRevision,
    enabled, predictOnOpen, contextTurns, memory: memoryEnabled,
  })

  let idSeq = 0
  const states = new Map()
  const pausedSessions = new Set()
  const presence = new Map()

  // Whitelist metadata. Never forward provider error bodies or local paths.
  function report(level, message, detail = {}) {
    try {
      const logger = ctx.logger
      const write = logger?.[level] ?? logger?.debug
      const safe = {}
      for (const key of ['outcome', 'modelCalls', 'latencyMs', 'variant', 'chars', 'source', 'contextTurns', 'provider', 'model', 'code']) {
        if (detail[key] != null) safe[key] = detail[key]
      }
      write?.call(logger, '[composer-autocomplete] ' + message, safe)
    } catch { /* logging must not disrupt the composer */ }
  }
  const log = (message, detail) => report('info', message, detail)
  const warn = (message, detail) => report('warn', message, detail)

  function variantKeyFor(turns = contextTurns, memory = memoryEnabled, styled = false) {
    const base = formatVariantKey(clampContextTurns(turns), memory, PROMPT_VERSION) + (styled ? '.style' : '')
    const { strategy } = configStore.current
    return strategy === 'balanced' ? base : base + ';strategy=' + strategy
  }

  const configStore = createConfigStore(cfg, { warn })
  const preferences = createPreferences({
    file: [false, null, ''].includes(cfg.statsFile) ? false : configStore.sidecar('preferences'), warn,
  })
  const privacy = createPrivateSessions({ file: configStore.sidecar('private-sessions'), warn })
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
  let learningEpoch = 0
  const learningEnabled = () => configStore.current.personalization && !configStore.readError
  const statsStore = createStatsStore(cfg, {
    promptVersion: PROMPT_VERSION,
    getPricing: () => configStore.current,
    configUnreadable: () => Boolean(configStore.readError),
    getDefaultVariant: () => variantKeyFor(),
    isDisposed: () => disposed,
    warn,
  })
  const modelResolver = createModelResolver(ctx, () => configStore.current)
  const priceReference = createPriceReference({
    cacheFile: cfg.priceCacheFile === false || cfg.priceCacheFile === '' ? '' : (cfg.priceCacheFile || undefined),
    ...(typeof cfg.priceSourceUrl === 'string' && cfg.priceSourceUrl ? { sourceUrl: cfg.priceSourceUrl } : {}),
    ...(Number.isFinite(Number(cfg.priceTimeoutMs)) && Number(cfg.priceTimeoutMs) > 0 ? { timeoutMs: Number(cfg.priceTimeoutMs) } : {}),
    warn,
  })
  const fxOptions = {
    cacheFile: cfg.fxCacheFile === false || cfg.fxCacheFile === '' ? '' : (cfg.fxCacheFile || undefined),
    ...(Number.isFinite(Number(cfg.fxTimeoutMs)) && Number(cfg.fxTimeoutMs) > 0 ? { timeoutMs: Number(cfg.fxTimeoutMs) } : {}),
    warn,
  }
  if (typeof cfg.fxSourceUrl === 'string' && cfg.fxSourceUrl) {
    fxOptions.sourceUrl = cfg.fxSourceUrl
    // A custom (often local test) source must not silently fall back to the public network.
    fxOptions.fallbackUrl = typeof cfg.fxFallbackUrl === 'string' ? cfg.fxFallbackUrl : ''
  } else if (typeof cfg.fxFallbackUrl === 'string' && cfg.fxFallbackUrl) {
    fxOptions.fallbackUrl = cfg.fxFallbackUrl
  }
  const fxRate = createFxRate(fxOptions)

  // One Host owns all windows. Keep the last write to each logical field,
  // not a history of values. A provider and its model form one route.
  let configRevision = 0
  let lastReplace = 0
  const configWrites = new Map()
  function configKeys(body) {
    return Object.keys(body).filter(key => key === 'modelRate' ||
      (key !== 'rates' && Object.hasOwn(configStore.current, key)))
      .map(key => key === 'provider' || key === 'model' ? 'route' : key)
  }
  function recordConfigWrite(body) {
    configRevision += 1
    if (body.reset === true) {
      lastReplace = configRevision
      configWrites.clear()
    } else {
      for (const key of configKeys(body)) configWrites.set(key, configRevision)
    }
  }
  const configView = () => ({
    settingsEpoch, configRevision, readError: configStore.readError,
    persistent: configStore.persistent, lastSaveError: configStore.lastSaveError,
    reasoningEfforts: [...REASONING_EFFORTS],
    config: configStore.snapshot(), preferences: preferences.snapshot(),
  })

  function touchPresence(sid) {
    if (!enabled || !sid) return
    const now = Date.now()
    if (presence.size >= 256) {
      for (const [key, at] of presence) if (now - at >= presenceTtlMs) presence.delete(key)
    }
    presence.set(sid, now)
  }

  function suggestionPayloadFor(sid) {
    const st = states.get(sid)
    return {
      ok: true,
      ...settings(),
      ...sessionFlags(sid),
      timingId: ['generating', 'ready'].includes(st?.status) ? st.timing?.id : undefined,
      status: st?.status || 'idle',
      suggestion: st?.suggestion || null,
      ...errorFields(st?.error),
      abstained: Boolean(st?.abstained),
      outcome: st?.outcome || null,
    }
  }

  const eventHub = createEventHub({
    heartbeatMs: 3500,
    onHeartbeat: suggestionPayloadFor,
  })
  const notifySession = (sid) => eventHub.emitSession(sid, suggestionPayloadFor(sid))
  const notifyAllSessions = () => eventHub.emitAll(sid => {
    // A settings window can have no composer of its own. Reconcile each
    // subscribed session just as a fresh polling request would.
    syncSession(sid)
    return suggestionPayloadFor(sid)
  })

  function syncSession(sid) {
    if (!enabled || isPrivate(sid)) return
    if (!predictOnOpen) {
      // The first live reply can finish before the composer gets a session ID.
      const pending = states.get(sid)
      if (pending?.firstUntil > Date.now()) maybeGenerate(sid, pending)
      return
    }
    const st = stateOf(sid)
    if (st.initialized) maybeGenerate(sid, st)
    else ensureHistory(sid, st)
  }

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
      completed: false, initialized: false, historyLoading: false, epoch: 0,
      sessionModel: null, foldedModel: null, resolved: null,
      suggestion: null, status: 'idle', error: null,
      token: null, abort: null, timer: null, triedKey: '',
    }
  }

  function stateOf(sid) {
    let st = states.get(sid)
    if (!st) {
      if (states.size >= 256) {
        for (const [key, old] of states) {
          if (key !== sid && old.status !== 'generating') { states.delete(key); break }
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

  function isPresent(sid) {
    if (eventHub.has(sid)) return true
    const at = presence.get(sid)
    return typeof at === 'number' && Date.now() - at < presenceTtlMs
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
        if (!pending.accepted && pending.statsEpoch === statsStore.epoch) statsStore.recordDropped(pending.variantKey, pending.day, pending.group)
      }
      st.pendingChoice = null
    }
  }

  function invalidateLearning() {
    learningEpoch++
    clearAll(true)
    settingsRevision++
    eventHub.emitAll(suggestionPayloadFor)
  }

  function keyFor(st) {
    const keep = clampContextTurns(contextTurns)
    const picked = (Array.isArray(st.exchanges) ? st.exchanges : []).slice(-keep)
    const meta = [String(keep), memoryEnabled ? 'memory' : 'plain', String(memoryChars), String(memoryRounds)].join('\u0000')
    const raw = meta + '\u0000' + picked.map((ex) => (ex.provenance || '') + '\u0001' + ex.user + '\u0001' + ex.assistant).join('\u0002')
    return createHash('sha256').update(raw).digest('hex')
  }

  async function readSessionEvents(sid) {
    const lookup = (serviceName) => {
      try {
        if (typeof ctx.get === 'function') return ctx.get(serviceName)
        return ctx[serviceName]
      } catch { return undefined }
    }
    const sessions = lookup('sessions')
    const live = sessions && typeof sessions.get === 'function' ? sessions.get(sid) : undefined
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

  function ensureHistory(sid, st) {
    if (st.initialized || st.historyLoading || disposed || privacy.excludesHistory(sid)) return
    st.historyLoading = true
    const epoch = st.epoch
    Promise.resolve()
      .then(() => {
        if (!disposed && enabled && predictOnOpen && states.get(sid) === st &&
            st.epoch === epoch && !isPrivate(sid)) return readSessionEvents(sid)
      })
      .then((history) => {
        if (disposed || st.epoch !== epoch || states.get(sid) !== st || !enabled || !predictOnOpen) return
        st.initialized = true
        if (history) {
          const { events, route } = history
          const hx = pickLastExchange(events)
          const recent = pickRecentExchanges(events, MAX_STORED_EXCHANGES)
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
        maybeGenerate(sid, st)
      })
      .catch(() => {
        if (disposed || st.epoch !== epoch || states.get(sid) !== st || !enabled || !predictOnOpen) return
        st.initialized = true
        warn('history read failed', { code: 'READ_FAILED' })
      })
      .finally(() => { st.historyLoading = false })
  }

  async function generate(st, sid) {
    const token = Symbol('prediction')
    const key = keyFor(st)
    const startedAt = Date.now()
    const generationStatsEpoch = statsStore.epoch
    const config = configStore.current
    const plan = predictionPlan(config, st.exchanges.at(-1), contextTurns, maxInputChars, memoryEnabled)
    const sampleEpoch = learningEnabled() ? learningEpoch : null
    let variant = variantKeyFor(plan.contextTurns, plan.memoryEnabled)
    const timing = { id: randomUUID(), statsEpoch: generationStatsEpoch, first: null }
    st.timing = timing
    st.token = token
    st.triedKey = key
    st.status = 'generating'
    st.error = null
    st.suggestion = null
    st.resolved = null
    st.abstained = false
    st.outcome = null
    st.outcomeAt = 0
    st.lastLatencyMs = null
    notifySession(sid)

    const controller = new AbortController()
    st.abort = controller
    const { timeoutMs, maxCandidates } = plan
    const deadline = startedAt + timeoutMs
    const timer = setTimeout(expire, timeoutMs)
    st.timer = timer
    const signal = controller.signal
    let currentCandidate = null
    function fail(code, candidate = null) {
      st.token = null
      st.status = 'error'
      const model = candidate ? { provider: candidate.provider, model: candidate.model } : null
      st.error = { code, id: ++idSeq, model }
      if (code === 'TIMEOUT') {
        st.error.timeout = { ms: timeoutMs, fast: config.strategy === 'fast' }
      }
      settle(code === 'TIMEOUT' ? 'TIMEOUT' : 'ERROR')
      warn('prediction failed', { outcome: st.outcome, code, modelCalls })
      notifySession(sid)
    }
    function expire() {
      if (disposed || st.token !== token) return
      st.timer = null
      st.abort = null
      fail('TIMEOUT', currentCandidate)
      controller.abort()
    }
    const isCurrent = () => {
      if (disposed || st.token !== token) return false
      if (Date.now() < deadline) return true
      expire()
      return false
    }
    let failure = null
    function noteFailure(err, cand) {
      const code = providerErrorCode(err)
      // Preserve TIMEOUT accounting when any attempted candidate timed out.
      if (!failure || (code === 'TIMEOUT' && failure.code !== 'TIMEOUT')) failure = { code, cand }
      warn('helper candidate failed', { provider: cand.provider, model: cand.model, code })
    }
    let group = null
    let modelCalls = 0
    let settled = false
    const settle = (outcome, reason) => {
      if (settled) return
      settled = true
      const latencyMs = Date.now() - startedAt
      st.outcome = outcome
      st.outcomeAt = Date.now()
      st.lastLatencyMs = latencyMs
      if (generationStatsEpoch === statsStore.epoch) {
        statsStore.recordOutcome({ outcome, latencyMs, variant, reason, group,
          day: outcome === 'PREDICTED' ? st.suggestion.day : localDayKey() })
      }
      log('prediction outcome', { outcome, latencyMs, variant, modelCalls })
    }

    const abstain = (reason) => {
      st.token = null
      st.status = 'idle'
      st.abstained = true
      settle('ABSTAIN', reason)
      notifySession(sid)
    }
    try {
      if (configStore.readError) return fail(configStore.readError)
      if (statsStore.readError && (configStore.current.dailyCalls || configStore.current.dailyBudget)) {
        return fail(statsStore.readError)
      }
      const latest = st.exchanges.at(-1)
      if (latest.provenance === 'reaction' || handsFloorToPredictor(latest.assistant)) return abstain('local')
      const { input, lang } = buildPredictionInput(st.exchanges, {
        ...plan, memoryChars, memoryRounds,
        redactSecrets: configStore.current.redactSecrets !== false,
      })
      const hint = sampleEpoch === learningEpoch ? preferences.hint(lang) : ''
      st.usedStyle = Boolean(hint)
      // Only fixed style descriptors cross the session boundary. Distinguish
      // actual usage (not just the setting) in the existing variant breakdown.
      if (hint) variant = variantKeyFor(plan.contextTurns, plan.memoryEnabled, true)
      const system = predictionPrompt(input, lang, st.firstTurn) + (hint ? '\n' + hint : '')
      if (!ctx.llm || typeof ctx.llm.prepareCall !== 'function') {
        return fail('LLM_UNAVAILABLE')
      }
      const sessionModel = st.sessionModel ?? st.foldedModel
      const { provider, fallback } = configStore.current
      if (!sessionModel && provider === 'auto' && fallback !== 'any') return fail('NO_SESSION_MODEL')
      const candidates = modelResolver.buildKnownCandidates(sessionModel)
      let catalogLoaded = false
      const minFallbackMs = timeoutMs >= 3000 ? 2500 : Math.floor(timeoutMs * 0.25)
      for (let ci = 0; ci < maxCandidates; ci += 1) {
        if (!isCurrent()) return
        if (ci > 0 && deadline - Date.now() < minFallbackMs) {
          warn('skipping fallback candidate due to low remaining timeout budget', { outcome: 'TIMEOUT', modelCalls })
          break
        }
        if (ci >= candidates.length) {
          if (catalogLoaded) break
          catalogLoaded = true
          currentCandidate = null
          const more = await modelResolver.loadFallbackCandidates(candidates, deadline, signal, sessionModel)
          if (!isCurrent()) return
          for (const cand of more) if (candidates.length < 4) candidates.push(cand)
          if (ci >= candidates.length) break
        }
        const cand = candidates[ci]
        currentCandidate = cand
        try {
          let requestedEffort
          const call = await ctx.llm.prepareCall(
            { provider: cand.provider, model: cand.model, maxTokens: maxOutputTokens },
            signal,
            (controls, model) => {
              const effort = pickPredictionEffort(model?.reasoning?.efforts, plan.reasoningEffort)
              requestedEffort = effort
              return effort === undefined ? controls : { ...controls, reasoningEffort: effort }
            },
          )
          if (!isCurrent()) return
          if (ci > 0 && deadline - Date.now() < minFallbackMs) break
          const options = {
            ...call.config,
            messages: [{ role: 'user', content: [{ type: 'text', text: input }] }],
            system,
            signal,
          }
          let raw = ''
          let finish = null
          if (!isPresent(sid)) {
            cancelPending(st)
            if (!modelCalls) st.triedKey = ''
            return
          }
          const ticket = statsStore.reserve(variant, cand, requestedEffort)
          if (ticket.error) return fail(ticket.error, cand)
          group = ticket.group
          modelCalls += 1
          for await (const chunk of call.stream(options)) {
            // A provider may still return usage for an already dispatched,
            // cancelled call. The ticket rejects reports after a stats reset.
            if (chunk?.type === 'usage') ticket.usage(chunk.usage)
            if (!isCurrent()) return
            if (chunk?.type === 'text-delta') raw += chunk.text || ''
            else if (chunk?.type === 'finish') finish = chunk.reason
          }
          if (!isCurrent()) return
          if (finish && typeof finish === 'object' && finish.kind !== 'stop' && finish.kind !== 'max-tokens') {
            noteFailure(finish, cand)
            continue
          }
          const parsed = classifyPrediction(raw, maxSuggestionChars)
          st.resolved = { provider: cand.provider, model: cand.model, source: cand.source }
          if (finish?.kind === 'max-tokens') return abstain('truncated')
          if (parsed.abstained) return abstain(parsed.reason)
          if (isUnconfirmedApproval(parsed.text, latest.assistant) ||
              conflictsWithIntent(parsed.text, latest) ||
              st.exchanges.slice(-Math.min(contextTurns, 3)).some(ex =>
                echoesAcceptedFrame(parsed.text, ex, ex === latest))) return abstain('filtered')
          st.token = null
          const text = parsed.text
          const createdAt = Date.now()
          const day = localDayKey(createdAt)
          const suggestion = { id: ++idSeq, text, createdAt, variant, day, resolved: st.resolved }
          const previous = st.pendingChoice
          if (previous && !previous.resolved) {
            previous.resolved = true
            if (!previous.accepted && previous.statsEpoch === statsStore.epoch) {
              statsStore.recordDropped(previous.variantKey, previous.day, previous.group)
            }
          }
          st.suggestion = suggestion
          // An asynchronous Tab receipt may be lost or arrive after turn/start.
          // Keep one in-memory reference until the next message to avoid
          // training the user's style on a copy of our own suggestion.
          st.offeredText = text
          st.pendingChoice = {
            startedAt, timing, group, shown: false, suggestionId: suggestion.id,
            variantKey: variant, day, resolved: false, accepted: false, statsEpoch: generationStatsEpoch,
            sampleEpoch, length: Array.from(text).length,
          }
          st.status = 'ready'
          st.error = null
          st.abstained = false
          settle('PREDICTED')
          if (timing.first === 'late') statsStore.mark(variant, day, 'late', null, group)
          log('suggestion ready', { chars: Array.from(text).length, provider: cand.provider, model: cand.model, source: cand.source })
          notifySession(sid)
          break
        } catch (err) {
          if (!isCurrent()) return
          noteFailure(err, cand)
        }
      }
      if (!isCurrent()) return
      if (failure) return fail(failure.code, failure.cand)
      fail(candidates.length ? 'NO_RESULT' : 'NO_MODEL')
    } catch (err) {
      if (!isCurrent()) return
      fail(providerErrorCode(err), currentCandidate)
    } finally {
      clearTimeout(timer)
      if (st.timer === timer) st.timer = null
      if (st.abort === controller) st.abort = null
    }
  }

  function maybeGenerate(sid, st) {
    if (disposed || !enabled || isPrivate(sid) || pausedSessions.has(sid) || !isPresent(sid)) return
    if (!st.completed) return
    const latest = Array.isArray(st.exchanges) ? st.exchanges[st.exchanges.length - 1] : null
    if (!latest || !latest.user.trim() || !latest.assistant.trim()) return
    const key = keyFor(st)
    if (st.status === 'generating') return
    if (st.triedKey === key) return
    st.firstUntil = 0
    void generate(st, sid)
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
    if (choice.sampleEpoch !== learningEpoch || !learningEnabled()) return
    preferences.feedback({
      length: choice.length, kind, retainedChars: result?.retainedChars ?? 0, measured: result?.measured !== false,
    })
  }

  function classifyUserText(st, text) {
    const accepted = st.acceptedChoice
    st.acceptedChoice = null
    const offered = st.offeredText
    st.offeredText = null
    if (!accepted && offered && st.learningEpoch === learningEpoch) {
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
      if (!isAcceptedOne && pending.shown && st.learningEpoch === learningEpoch) learnChoice(pending, 'ignored')
      if (!isAcceptedOne && pending.statsEpoch === statsStore.epoch) {
        if (pending.shown) statsStore.recordChoice('ignored', 0, pending.variantKey, pending.day, pending.group)
        else statsStore.mark(pending.variantKey, pending.day, 'unseen', null, pending.group)
      }
    }
    if (accepted && st.learningEpoch === learningEpoch) {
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
    if (disposed || !event || typeof event.type !== 'string') return
    const sid = sessionIdOf(session)
    if (!sid || isPrivate(sid)) return
    if (!enabled && !['model/selection', 'request/header'].includes(event.type)) return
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
        st.learningEpoch = learningEnabled() && !pausedSessions.has(sid) ? learningEpoch : null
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
        notifySession(sid)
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
          if (st.learningEpoch === learningEpoch && learningEnabled() &&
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
          while (st.exchanges.length > MAX_STORED_EXCHANGES) st.exchanges.shift()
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
        if (st.completed) maybeGenerate(sid, st)
        break
      }
      default:
        break
    }
  }

  // ---- same-origin routes used by the Client half ----------------------------

  function registerRoutes(disposers) {
    const webServer = ctx.webServer ?? (typeof ctx.get === 'function' ? ctx.get('webServer') : null)
    if (!webServer || typeof webServer.register !== 'function') {
      warn('webServer service is unavailable; HTTP routes were not registered')
      return
    }
    const route = createRouter(webServer, disposers)

    // Reading toolbar state must never count as an active composer.
    route('GET', '/composer-autocomplete/session-state', async (req, res) => {
      const sid = new URL(req.url || '/', 'http://localhost').searchParams.get('sessionId')
      if (!sid) return sendJson(res, 400, { ok: false, error: 'sessionId is required' })
      sendJson(res, 200, { ok: true, ...settings(), ...sessionFlags(sid) })
    })

    route('GET', '/composer-autocomplete/suggestion', async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost')
      const sid = url.searchParams.get('sessionId') || ''
      if (!sid) { sendJson(res, 400, { ok: false, error: 'sessionId is required' }); return }
      touchPresence(sid)
      syncSession(sid)
      sendJson(res, 200, suggestionPayloadFor(sid))
    })

    route('GET', '/composer-autocomplete/events', async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost')
      const sid = url.searchParams.get('sessionId') || ''
      if (!sid) { sendJson(res, 400, { ok: false, error: 'sessionId is required' }); return }
      eventHub.subscribe(sid, req, res, suggestionPayloadFor(sid))
      syncSession(sid)
    })

    route('POST', '/composer-autocomplete/state', async (req, res) => {
      const body = await readJsonBody(req)
      const invalid = (error) => sendJson(res, 400, { ok: false, error })
      if (!body || typeof body !== 'object' || Array.isArray(body)) return invalid('settings object required')
      if (body.init === true && settingsReady) return sendJson(res, 200, { ok: true, ...settings() })
      for (const field of ['enabled', 'predictOnOpen', 'memory', 'init']) {
        if (body[field] !== undefined && typeof body[field] !== 'boolean') return invalid(field + ' must be a boolean')
      }
      if (body.contextTurns !== undefined && !isValidContextTurns(body.contextTurns)) {
        return invalid('contextTurns must be an integer from ' + CONTEXT_TURNS_MIN + ' to ' + CONTEXT_TURNS_MAX)
      }
      if (!['enabled', 'predictOnOpen', 'contextTurns', 'memory'].some(key => body[key] !== undefined)) {
        return invalid('no settings provided')
      }
      const next = body.enabled ?? enabled
      const open = body.predictOnOpen ?? predictOnOpen
      const turns = body.contextTurns ?? contextTurns
      const memory = body.memory ?? memoryEnabled
      const changedContext = turns !== contextTurns || memory !== memoryEnabled
      if (!settingsReady || next !== enabled || open !== predictOnOpen || changedContext) {
        settingsReady = true
        settingsRevision += 1
        if (!next || changedContext) clearAll()
        if (!next) {
          presence.clear()
          pausedSessions.clear()
          for (const [id, old] of states) {
            if (old.sessionModel) states.set(id, {
              ...newState(), sessionModel: old.sessionModel, liveOnly: old.liveOnly, initialized: old.liveOnly,
            })
            else states.delete(id)
          }
        }
        enabled = next
        predictOnOpen = open
        contextTurns = turns
        memoryEnabled = memory
        log(enabled ? 'enabled by client' : 'disabled by client', { contextTurns })
        notifyAllSessions()
      }
      sendJson(res, 200, { ok: true, ...settings() })
    })

    // One timing race per prediction, shared by every window. Only count
    // misses once a usable suggestion exists. No draft content is accepted.
    route('POST', '/composer-autocomplete/input-start', async (req, res) => {
      const body = await readJsonBody(req)
      const st = states.get(body?.sessionId)
      const timing = st?.timing
      const valid = timing && body.epoch === settingsEpoch && timing.id === body.timingId &&
        timing.statsEpoch === statsStore.epoch && !timing.first &&
        (st.status === 'generating' || (st.status === 'ready' && st.pendingChoice?.timing === timing))
      if (valid) {
        timing.first = 'late'
        if (st.status === 'ready') {
          const p = st.pendingChoice
          statsStore.mark(p.variantKey, p.day, 'late', null, p.group)
        }
      }
      sendJson(res, 200, { ok: true, ignored: !valid })
    })

    route('POST', '/composer-autocomplete/shown', async (req, res) => {
      const body = await readJsonBody(req)
      const st = states.get(body?.sessionId)
      const pending = st?.pendingChoice
      const valid = pending && !pending.resolved && st.suggestion?.id === body.id &&
        pending.suggestionId === body.id && body.epoch === settingsEpoch
      if (valid) markShown(pending)
      sendJson(res, 200, { ok: true, ignored: !valid })
    })

    route('POST', '/composer-autocomplete/provenance', async (req, res) => {
      const body = await readJsonBody(req)
      const sid = typeof body?.sessionId === 'string' ? body.sessionId : ''
      if (!sid) { sendJson(res, 400, { ok: false, error: 'sessionId is required' }); return }
      const undo = body.kind === 'undo'
      const receipt = body.receipt
      const scoped = typeof receipt === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(receipt)
      if ((undo || receipt !== undefined) && !scoped) {
        return sendJson(res, 400, { ok: false, error: 'Invalid receipt' })
      }
      if (!undo && (body.kind !== 'accept' || typeof body.text !== 'string' || !body.text.trim())) {
        sendJson(res, 400, { ok: false, error: 'kind must be "accept" with non-empty text' })
        return
      }
      const st = states.get(sid)
      // A model/settings change can withdraw the ghost while its draft
      // remains editable. Keep undo tied to that original stats bucket.
      const frozen = undo && st?.acceptedChoice?.suggestionId === body.suggestionId
        ? st?.acceptedChoice?.origin : null
      const pending = frozen || st?.pendingChoice
      // A receipt belongs to one insertion, not the entire session. Remember
      // revocations even if the matching Tab report is still in flight.
      if (scoped && (!pending || (pending.resolved && !frozen) || body.epoch !== settingsEpoch ||
          body.suggestionId !== pending.suggestionId)) {
        return sendJson(res, 200, { ok: true, ignored: true })
      }
      if (undo) {
        const receipts = pending.receipts ??= new Map()
        if (!receipts.has(receipt) && receipts.size >= 64) return sendJson(res, 200, { ok: true, ignored: true })
        receipts.set(receipt, false)
        if (pending.accepted && !pending.legacyTab && ![...receipts.values()].some(Boolean)) {
          pending.accepted = false
          if (st.acceptedChoice?.suggestionId === pending.suggestionId) st.acceptedChoice = null
          if (pending.resolved && pending.statsEpoch === statsStore.epoch) {
            statsStore.recordDropped(pending.variantKey, pending.day, pending.group)
          } else if (pending.dismissed) dismissChoice(pending)
        }
        return sendJson(res, 200, { ok: true })
      }
      const idMatches = body.suggestionId === undefined || body.suggestionId === null
        || (Boolean(pending) && pending.suggestionId === body.suggestionId)
      const lateTab = st?.liveTurn && !st.currentUser && pending && !pending.resolved &&
        body.epoch === settingsEpoch && body.suggestionId === pending.suggestionId
      const offered = st?.suggestion?.id === pending?.suggestionId && st?.suggestion
        ? st.suggestion.text : lateTab ? st.offeredText : null
      const liveText = offered ? String(offered).replace(/\r\n/g, '\n').trim() : null
      const textMatches = liveText !== null && String(body.text).replace(/\r\n/g, '\n').trim() === liveText
      if (!pending || pending.resolved || !idMatches || !textMatches ||
          (body.epoch !== undefined && body.epoch !== settingsEpoch)) {
        log('ignored late or unmatched accept report', {})
        sendJson(res, 200, { ok: true, ignored: true })
        return
      }
      if (scoped) {
        const receipts = pending.receipts ??= new Map()
        if (receipts.has(receipt) || receipts.size >= 64) return sendJson(res, 200, { ok: true, ignored: true })
        receipts.set(receipt, true)
      } else pending.legacyTab = true
      markShown(pending)
      if (!pending.tabbed && pending.statsEpoch === statsStore.epoch) statsStore.mark(pending.variantKey, pending.day, 'tabs', null, pending.group)
      pending.tabbed = true
      st.acceptedChoice = {
        origin: pending,
        text: liveText, at: Date.now(), suggestionId: pending.suggestionId, group: pending.group,
        variantKey: pending.variantKey, day: pending.day, statsEpoch: pending.statsEpoch,
        sampleEpoch: pending.sampleEpoch, length: pending.length,
      }
      pending.accepted = true
      sendJson(res, 200, { ok: true })
    })

    route('POST', '/composer-autocomplete/privacy', async (req, res) => {
      const body = await readJsonBody(req)
      const sid = body?.sessionId
      if (typeof sid !== 'string' || !sid.trim() || sid.length > 4096 || typeof body.privateSession !== 'boolean') {
        return sendJson(res, 400, { ok: false, error: 'INVALID_PRIVACY' })
      }
      if (body.epoch !== settingsEpoch || disposed) {
        return sendJson(res, 409, { ok: false, error: 'STALE_SESSION' })
      }
      if (!body.privateSession && body.privacyRevision !== (privacyRevisions.get(sid) ?? 0)) {
        return sendJson(res, 409, { ok: false, error: 'STALE_PRIVACY', ...settings(), ...sessionFlags(sid) })
      }
      const changing = isPrivate(sid) !== body.privateSession || temporaryPrivate.has(sid)
      const saved = !privacy.readError && (!changing || privacy.setPrivate(sid, body.privateSession))
      if (changing || body.privateSession || !saved) {
        if (saved) temporaryPrivate.delete(sid)
        else if (!privacy.readError) temporaryPrivate.add(sid)
        // Removing the state also invalidates asynchronous history reads,
        // old Tab receipts, timing IDs, and unfinished turns in every window.
        for (const [id, st] of states) {
          if (id !== sid && !privacy.readError) continue
          cancelPending(st)
          states.delete(id)
        }
        settingsRevision++
        if (privacy.readError) eventHub.emitAll(suggestionPayloadFor)
        else {
          if (body.privateSession || !saved) privacyRevisions.set(sid, settingsRevision)
          else privacyRevisions.delete(sid)
          notifySession(sid)
        }
      }
      sendJson(res, saved ? 200 : 503, {
        ...suggestionPayloadFor(sid), ok: saved,
        ...(!saved ? { error: privacy.readError || privacy.lastSaveError || 'PRIVACY_WRITE_FAILED' } : {}),
      })
    })

    route('POST', '/composer-autocomplete/pause', async (req, res) => {
      const body = await readJsonBody(req)
      const sid = body?.sessionId
      if (!sid || typeof sid !== 'string' || typeof body.paused !== 'boolean') {
        return sendJson(res, 400, { ok: false, error: 'INVALID_PAUSE' })
      }
      if (!enabled || body.epoch !== settingsEpoch) {
        return sendJson(res, 409, { ok: false, error: 'STALE_SESSION' })
      }
      if (pausedSessions.has(sid) !== body.paused) {
        if (body.paused) {
          pausedSessions.add(sid)
          const st = states.get(sid)
          if (st) {
            st.learningEpoch = null
            cancelPending(st)
            st.suggestion = null
            st.resolved = null
            st.triedKey = ''
            const pending = st.pendingChoice
            if (pending && !pending.resolved && !pending.accepted) {
              pending.resolved = true
              if (pending.statsEpoch === statsStore.epoch) statsStore.recordDropped(pending.variantKey, pending.day, pending.group)
            }
            st.error = null
            st.status = 'idle'
            st.firstUntil = 0
          }
        } else {
          pausedSessions.delete(sid)
        }
        settingsRevision++
        if (!body.paused) {
          const st = states.get(sid)
          if (st) maybeGenerate(sid, st)
        }
        notifySession(sid)
      }
      sendJson(res, 200, suggestionPayloadFor(sid))
    })

    function dismissChoice(pending) {
      if (!pending || pending.resolved) return
      pending.dismissed = true
      if (pending.accepted) return
      markShown(pending)
      learnChoice(pending, 'ignored')
      pending.resolved = true
      if (pending.statsEpoch === statsStore.epoch) statsStore.recordChoice('ignored', 0, pending.variantKey, pending.day, pending.group)
    }

    route('POST', '/composer-autocomplete/dismiss', async (req, res) => {
      const body = await readJsonBody(req)
      const sid = typeof body?.sessionId === 'string' ? body.sessionId : ''
      if (!sid) { sendJson(res, 400, { ok: false, error: 'sessionId is required' }); return }
      const st = states.get(sid)
      let changed = false
      // Older clients sent only an id for suggestions. An unscoped Esc on an
      // old error must never dismiss a newer suggestion in another window.
      if (st?.suggestion && body.id === st.suggestion.id && body.errorId === undefined &&
          (body.epoch === undefined || body.epoch === settingsEpoch)) {
        st.suggestion = null
        st.status = 'idle'
        st.resolved = null
        st.abstained = false
        changed = true
        dismissChoice(st.pendingChoice)
      } else if (st?.error && body.errorId === st.error.id && body.id === undefined && body.epoch === settingsEpoch) {
        st.status = 'idle'
        st.error = null
        changed = true
      }
      if (changed) notifySession(sid)
      sendJson(res, 200, { ok: true, ignored: !changed })
    })

    const sendStats = conditionalJson(settingsEpoch, 'stats')
    const sendConfig = conditionalJson(settingsEpoch, 'config')
    route('GET', '/composer-autocomplete/stats', async (req, res) => {
      sendStats(req, res, [configRevision, configStore.readError, statsStore.snapshotKey()],
        () => ({ ok: true, ...statsStore.summary() }))
    })

    route('POST', '/composer-autocomplete/storage/retry', async (req, res) => {
      const body = await readJsonBody(req)
      const recoveringConfig = Boolean(configStore.readError)
      const recoveringStats = Boolean(statsStore.readError)
      if (body?.action === 'backup-reset' && body.target === 'config') {
        if (!configStore.backupAndReset().ok) {
          return sendJson(res, 503, { ok: false, error: 'CONFIG_RECOVERY_FAILED' })
        }
      } else if (body?.action === 'retry') {
        configStore.retryRead()
        statsStore.retryRead()
      } else {
        return sendJson(res, 400, { ok: false, error: 'INVALID_RECOVERY_ACTION' })
      }
      if (recoveringConfig && !configStore.readError) recordConfigWrite({ reset: true })
      // No re-dispatch on a storage operation. A new turn will use the
      // restored settings. Only retire warnings that have actually cleared.
      for (const [sid, st] of states) {
        const code = st.error?.code
        if ((code === 'CONFIG_READ_FAILED' && recoveringConfig && !configStore.readError) ||
            (code === 'STATS_READ_FAILED' && recoveringStats && !statsStore.readError)) {
          st.status = 'idle'
          st.error = null
          notifySession(sid)
        }
      }
      const error = configStore.readError || (body.action === 'retry' && statsStore.readError)
      sendJson(res, error ? 503 : 200, error ? { ok: false, error } : { ok: true })
    })

    route('POST', '/composer-autocomplete/stats/reset', async (req, res) => {
      const body = await readJsonBody(req)
      if (body?.action !== 'reset') {
        sendJson(res, 400, { ok: false, error: 'action must be "reset"' })
        return
      }
      if (statsStore.readError) {
        return sendJson(res, 503, { ok: false, error: statsStore.readError, persisted: false, ...statsStore.summary() })
      }
      const saved = statsStore.reset()
      // Do not let an outstanding prepareCall or fallback reserve a fresh
      // allowance on behalf of a prediction from before the reset.
      for (const [sid, st] of states) {
        if (st.status !== 'generating') continue
        cancelPending(st)
        notifySession(sid)
      }
      if (statsStore.persistent && (!saved || !saved.ok)) {
        sendJson(res, 500, { ok: false, error: 'STATS_WRITE_FAILED', persisted: false, ...statsStore.summary() })
        return
      }
      sendJson(res, 200, { ok: true, persisted: Boolean(saved?.persistent), ...statsStore.summary() })
    })

    route('POST', '/composer-autocomplete/preferences/reset', async (req, res) => {
      const body = await readJsonBody(req)
      if (body?.action !== 'reset') return sendJson(res, 400, { ok: false, error: 'INVALID_RESET' })
      if (body.epoch !== settingsEpoch || disposed) return sendJson(res, 409, { ok: false, error: 'STALE_SESSION' })
      const saved = preferences.reset()
      invalidateLearning()
      sendJson(res, saved ? 200 : 503, { ok: saved, preferences: preferences.snapshot() })
    })

    registerCatalogRoutes(route, { modelResolver, priceReference, fxRate, configStore })

    route(['GET', 'POST'], '/composer-autocomplete/config', async (req, res, method) => {
      if (method === 'GET') {
        const view = configView()
        // Learning and storage health can change without a configuration write.
        sendConfig(req, res, [configRevision, view.readError, view.lastSaveError, view.preferences],
          () => ({ ok: true, ...view }))
        return
      }
      const body = await readJsonBody(req)
      // Keep legacy single-window clients working. New clients send both
      // values from the snapshot that the user actually edited.
      if (body?.baseRevision !== undefined || body?.baseEpoch !== undefined) {
        const { baseRevision, baseEpoch } = body
        if (!Number.isSafeInteger(baseRevision) || baseRevision < 0 || typeof baseEpoch !== 'string') {
          return sendJson(res, 400, { ok: false, error: 'INVALID_CONFIG_REVISION' })
        }
        if (baseEpoch !== settingsEpoch || baseRevision > configRevision || baseRevision < lastReplace ||
            (body.reset === true && baseRevision !== configRevision) ||
            configKeys(body).some(key => configWrites.get(key) > baseRevision)) {
          return sendJson(res, 409, { ok: false, error: 'CONFIG_CONFLICT', ...configView() })
        }
      }
      const previous = configStore.current
      const enablingRedaction = !previous.redactSecrets
      const oldCurrency = previous.currency
      const wasLearning = previous.personalization
      const result = configStore.applyPatch(body)
      if (result.status !== 200) {
        sendJson(res, result.status, {
          ok: false,
          ...(result.persisted !== undefined ? { persisted: result.persisted } : null),
          error: result.error,
          ...(result.config ? { config: result.config } : null),
        })
        return
      }
      recordConfigWrite(oldCurrency !== result.config.currency ? { reset: true } : body)
      if (enablingRedaction && result.config.redactSecrets) {
        for (const [sid, st] of states) {
          if (st.status !== 'generating') continue
          cancelPending(st)
          notifySession(sid)
        }
      }
      if (wasLearning !== result.config.personalization) invalidateLearning()
      if (result.modelChanged) {
        clearAll()
        settingsRevision += 1
        notifyAllSessions()
      }
      log('runtime config updated', { provider: result.config.provider, model: result.config.model })
      sendJson(res, 200, {
        ok: true,
        configRevision,
        persisted: result.persisted,
        config: result.config, preferences: preferences.snapshot(),
        reasoningEfforts: [...REASONING_EFFORTS],
        ...settings(),
      })
    })

    route('GET', '/composer-autocomplete/status', async (_req, res) => {
      const now = Date.now()
      const present = eventHub.sessions().filter(sid => !isPrivate(sid))
      for (const [sid, at] of presence) if (!eventHub.has(sid) && now - at < presenceTtlMs && !isPrivate(sid)) present.push(sid)
      const sessions = []
      for (const [sid, st] of states) {
        sessions.push({
          sessionId: sid, status: st.status, hasSuggestion: Boolean(st.suggestion),
          suggestionChars: st.suggestion ? Array.from(st.suggestion.text).length : 0,
          ...errorFields(st.error), lastEvent: st.lastEvent, lastEventAt: st.lastEventAt,
          initialized: st.initialized, completed: st.completed,
          exchanges: Array.isArray(st.exchanges) ? st.exchanges.length : 0,
          abstained: Boolean(st.abstained),
          outcome: st.outcome || null,
          latencyMs: st.lastLatencyMs == null ? null : st.lastLatencyMs,
          outcomeAt: st.outcomeAt || null,
          sessionModel: st.sessionModel ?? st.foldedModel, resolved: st.resolved || null,
          present: present.includes(sid),
        })
      }
      const cur = configStore.current
      sendJson(res, 200, {
        ok: true, ...settings(), promptVersion: PROMPT_VERSION,
        sseSubscribers: eventHub.size(),
        config: {
          personalization: cur.personalization, strategy: cur.strategy, provider: cur.provider, model: cur.model, reasoningEffort: cur.reasoningEffort,
          maxOutputTokens, maxSuggestionChars,
          maxInputChars, contextTurns, memory: memoryEnabled, memoryChars, memoryRounds,
          timeoutMs: cur.timeoutMs, priceInputPerM: cur.priceInputPerM, priceOutputPerM: cur.priceOutputPerM,
          priceCacheReadPerM: cur.priceCacheReadPerM, currency: cur.currency,
          statsPersistent: statsStore.persistent, configPersistent: configStore.persistent,
        },
        present, sessions,
      })
    })
  }

  const disposers = []
  const dispose = () => {
    if (disposed) return
    disposed = true
    eventHub.closeAll()
    priceReference.dispose()
    fxRate.dispose()
    for (const st of states.values()) cancelPending(st)
    preferences.flush()
    statsStore.flush()
    for (const d of disposers.reverse()) { try { if (typeof d === 'function') d() } catch { /* ignore */ } }
    states.clear()
    presence.clear()
  }
  try {
    if (typeof ctx.on === 'function') disposers.push(ctx.on('session/event', onSessionEvent))
    registerRoutes(disposers)
    return dispose
  } catch (err) {
    dispose()
    throw err
  }
}
