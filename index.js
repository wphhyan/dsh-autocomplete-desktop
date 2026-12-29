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
import { createConfigStore, DEFAULTS } from './src/config.js'
import {
  CONTEXT_TURNS_MAX,
  CONTEXT_TURNS_MIN,
  formatVariantKey,
  REASONING_EFFORTS,
} from './src/contract.js'
import { createEventHub } from './src/events.js'
import { createFxRate } from './src/fx.js'
import { createModelResolver, foldedRoute, sessionRoute } from './src/models.js'
import { createPriceReference, matchReferencePriceCandidates, modelQueryTokens } from './src/pricing.js'
import {
  buildPredictionInput,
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

function sendJson(res, code, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

class InvalidBody extends Error {}

function readJsonBody(req, limit = 65536) {
  return new Promise((resolveBody, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    req.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > limit) {
        settled = true
        chunks.length = 0
        // Already-attached 'data' handler ignores further chunks once settled,
        // so the stream keeps draining without buffering into memory.
        reject(new InvalidBody('BODY_TOO_LARGE'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      const raw = Buffer.concat(chunks).toString('utf8').trim()
      if (!raw) return resolveBody({})
      try { resolveBody(JSON.parse(raw)) } catch { reject(new InvalidBody('INVALID_JSON')) }
    })
    req.on('error', (e) => { if (!settled) { settled = true; reject(e) } })
    req.on('close', () => { if (!settled) { settled = true; reject(new InvalidBody('INVALID_JSON')) } })
  })
}

// Write endpoints accept same-origin browser requests and JSON bodies only.
// Browsers send Origin/Sec-Fetch-Site on POST, blocking cross-site CSRF attempts
// whose CORS preflight would fail. Non-browser callers with no Origin still work.
function checkWriteRequest(req, res) {
  const headers = req.headers || {}
  if (String(headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') {
    sendJson(res, 403, { ok: false, error: 'FORBIDDEN_ORIGIN' })
    return false
  }
  const origin = headers.origin
  if (typeof origin === 'string' && origin) {
    if (!origin.startsWith('dsh-app://')) {
      let parsedHost = ''
      try { parsedHost = new URL(origin).host.toLowerCase() } catch { /* invalid origin */ }
      if (!parsedHost || parsedHost !== String(headers.host || '').toLowerCase()) {
        sendJson(res, 403, { ok: false, error: 'FORBIDDEN_ORIGIN' })
        return false
      }
    }
  }
  const contentType = String(headers['content-type'] || '').split(';')[0].trim().toLowerCase()
  if (contentType && contentType !== 'application/json') {
    sendJson(res, 415, { ok: false, error: 'UNSUPPORTED_MEDIA_TYPE' })
    return false
  }
  return true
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
  return { error: error?.code ?? null, errorId: error?.id ?? null, errorModel: error?.model ?? null }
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

  function variantKeyFor(turns = contextTurns, memory = memoryEnabled) {
    return formatVariantKey(clampContextTurns(turns), memory, PROMPT_VERSION)
  }

  const configStore = createConfigStore(cfg, { warn })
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
    config: configStore.snapshot(),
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
      paused: pausedSessions.has(sid),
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
    if (!enabled) return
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
      acceptedChoice: null,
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

  function clearAll() {
    for (const st of states.values()) {
      cancelPending(st)
      st.suggestion = null
      st.status = 'idle'
      st.error = null
      st.firstUntil = 0
      st.triedKey = ''
      st.resolved = null
      st.abstained = false
      st.outcome = null
      st.outcomeAt = 0
      st.lastLatencyMs = null
      const pending = st.pendingChoice
      if (pending && !pending.resolved) {
        pending.resolved = true
        if (!pending.accepted && pending.statsEpoch === statsStore.epoch) statsStore.recordDropped(pending.variantKey, pending.day)
      }
      st.pendingChoice = null
    }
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
    if (st.initialized || st.historyLoading || disposed) return
    st.historyLoading = true
    const epoch = st.epoch
    Promise.resolve()
      .then(() => readSessionEvents(sid))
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
    const variant = variantKeyFor()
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
    const { timeoutMs, maxCandidates } = configStore.current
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
    let modelCalls = 0
    let settled = false
    const settle = (outcome) => {
      if (settled) return
      settled = true
      const latencyMs = Date.now() - startedAt
      st.outcome = outcome
      st.outcomeAt = Date.now()
      st.lastLatencyMs = latencyMs
      if (generationStatsEpoch === statsStore.epoch) {
        statsStore.recordOutcome({ outcome, latencyMs, variant })
      }
      log('prediction outcome', { outcome, latencyMs, variant, modelCalls })
    }

    const abstain = () => {
      st.token = null
      st.status = 'idle'
      st.abstained = true
      settle('ABSTAIN')
      notifySession(sid)
    }
    try {
      if (configStore.readError) return fail(configStore.readError)
      if (statsStore.readError && (configStore.current.dailyCalls || configStore.current.dailyBudget)) {
        return fail(statsStore.readError)
      }
      const latest = st.exchanges.at(-1)
      if (latest.provenance === 'reaction' || handsFloorToPredictor(latest.assistant)) return abstain()
      const { input, lang } = buildPredictionInput(st.exchanges, {
        contextTurns, maxInputChars, memoryEnabled, memoryChars, memoryRounds,
        redactSecrets: configStore.current.redactSecrets !== false,
      })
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
          const call = await ctx.llm.prepareCall(
            { provider: cand.provider, model: cand.model, maxTokens: maxOutputTokens },
            signal,
            (controls, model) => {
              const effort = pickPredictionEffort(model?.reasoning?.efforts, configStore.current.reasoningEffort)
              return effort === undefined ? controls : { ...controls, reasoningEffort: effort }
            },
          )
          if (!isCurrent()) return
          if (ci > 0 && deadline - Date.now() < minFallbackMs) break
          const options = {
            ...call.config,
            messages: [{ role: 'user', content: [{ type: 'text', text: input }] }],
            system: predictionPrompt(input, lang, st.firstTurn),
            signal,
          }
          let raw = ''
          let finish = null
          if (!isPresent(sid)) {
            cancelPending(st)
            if (!modelCalls) st.triedKey = ''
            return
          }
          const ticket = statsStore.reserve(variant, cand)
          if (ticket.error) return fail(ticket.error, cand)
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
          const parsed = parsePrediction(raw, maxSuggestionChars)
          st.resolved = { provider: cand.provider, model: cand.model, source: cand.source }
          if (parsed.abstained || finish?.kind === 'max-tokens' ||
              isUnconfirmedApproval(parsed.text, latest.assistant) ||
              conflictsWithIntent(parsed.text, latest) ||
              st.exchanges.slice(-Math.min(contextTurns, 3)).some(ex =>
                echoesAcceptedFrame(parsed.text, ex, ex === latest))) return abstain()
          st.token = null
          const text = parsed.text
          const createdAt = Date.now()
          const day = localDayKey(createdAt)
          const suggestion = { id: ++idSeq, text, createdAt, variant, day, resolved: st.resolved }
          const previous = st.pendingChoice
          if (previous && !previous.resolved) {
            previous.resolved = true
            if (!previous.accepted && previous.statsEpoch === statsStore.epoch) {
              statsStore.recordDropped(previous.variantKey, previous.day)
            }
          }
          st.suggestion = suggestion
          st.pendingChoice = { startedAt, shown: false, suggestionId: suggestion.id, variantKey: variant, day, resolved: false, accepted: false, statsEpoch: generationStatsEpoch }
          st.status = 'ready'
          st.error = null
          st.abstained = false
          settle('PREDICTED')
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
    if (disposed || !enabled || pausedSessions.has(sid) || !isPresent(sid)) return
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
    statsStore.mark(pending.variantKey, pending.day, 'shown', Date.now() - pending.startedAt)
  }

  function classifyUserText(st, text) {
    const accepted = st.acceptedChoice
    st.acceptedChoice = null
    const result = analyzeProvenance(text, accepted ? accepted.text : null)
    const reaction = reactionAfterTab(text, accepted?.text)
    const pending = st.pendingChoice
    if (pending && !pending.resolved) {
      pending.resolved = true
      const isAcceptedOne = Boolean(accepted) && pending.suggestionId === accepted.suggestionId
      if (!isAcceptedOne && pending.statsEpoch === statsStore.epoch) {
        if (pending.shown) statsStore.recordChoice('ignored', 0, pending.variantKey, pending.day)
        else statsStore.mark(pending.variantKey, pending.day, 'unseen')
      }
    }
    if (accepted && accepted.statsEpoch === statsStore.epoch) {
      const variant = accepted.variantKey || variantKeyFor()
      const day = accepted.day || localDayKey(accepted.at || Date.now())
      if (result.kind === 'accepted') statsStore.recordChoice('unchanged', result.retainedChars, variant, day)
      else statsStore.recordChoice('edited', result.retainedChars, variant, day)
    }
    return reaction ? { kind: 'reaction', text: reaction } : result
  }

  function onSessionEvent(session, event) {
    if (disposed || !event || typeof event.type !== 'string') return
    const sid = sessionIdOf(session)
    if (!sid) return
    if (!enabled && !['model/selection', 'request/header'].includes(event.type)) return
    const st = stateOf(sid)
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
        if (event.data?.reason?.kind === 'completed' && st.currentUser && st.currentAssistant) {
          // A hot-loaded plugin may have missed the only header event. Never
          // let an older folded header override a newer explicit selection.
          st.foldedModel = st.sessionModel ? null : foldedRoute(session)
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
    const route = (method, routePath, fn) => {
      const allowed = Array.isArray(method) ? method : [method]
      disposers.push(webServer.register({
        kind: 'exact',
        path: routePath,
        async handler(req, res) {
          try {
            const m = String(req.method || '').toUpperCase()
            if (!allowed.includes(m)) {
              sendJson(res, 405, { ok: false, error: 'method not allowed' })
              return
            }
            if (m !== 'GET' && m !== 'HEAD' && !checkWriteRequest(req, res)) return
            await fn(req, res, m)
          } catch (e) {
            if (res.headersSent) return res.end()
            if (e instanceof InvalidBody) {
              sendJson(res, e.message === 'BODY_TOO_LARGE' ? 413 : 400, { ok: false, error: e.message })
              return
            }
            sendJson(res, 500, { ok: false, error: 'INTERNAL_ERROR' })
          }
        },
      }))
    }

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
            if (old.sessionModel) states.set(id, { ...newState(), sessionModel: old.sessionModel })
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
      if (body.kind !== 'accept' || typeof body.text !== 'string' || !body.text.trim()) {
        sendJson(res, 400, { ok: false, error: 'kind must be "accept" with non-empty text' })
        return
      }
      const st = states.get(sid)
      const pending = st?.pendingChoice
      const idMatches = body.suggestionId === undefined || body.suggestionId === null
        || (Boolean(pending) && pending.suggestionId === body.suggestionId)
      const liveText = st?.suggestion && pending && st.suggestion.id === pending.suggestionId
        ? String(st.suggestion.text).replace(/\r\n/g, '\n').trim()
        : null
      const textMatches = liveText !== null && String(body.text).replace(/\r\n/g, '\n').trim() === liveText
      if (!pending || pending.resolved || !idMatches || !textMatches ||
          (body.epoch !== undefined && body.epoch !== settingsEpoch)) {
        log('ignored late or unmatched accept report', {})
        sendJson(res, 200, { ok: true, ignored: true })
        return
      }
      markShown(pending)
      if (!pending.accepted && pending.statsEpoch === statsStore.epoch) statsStore.mark(pending.variantKey, pending.day, 'tabs')
      st.acceptedChoice = {
        text: body.text, at: Date.now(), suggestionId: pending.suggestionId,
        variantKey: pending.variantKey, day: pending.day, statsEpoch: pending.statsEpoch,
      }
      pending.accepted = true
      sendJson(res, 200, { ok: true })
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
            cancelPending(st)
            st.suggestion = null
            st.resolved = null
            st.triedKey = ''
            const pending = st.pendingChoice
            if (pending && !pending.resolved && !pending.accepted) {
              pending.resolved = true
              if (pending.statsEpoch === statsStore.epoch) statsStore.recordDropped(pending.variantKey, pending.day)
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
        const pending = st.pendingChoice
        if (pending && !pending.resolved && !pending.accepted) {
          markShown(pending)
          pending.resolved = true
          if (pending.statsEpoch === statsStore.epoch) statsStore.recordChoice('ignored', 0, pending.variantKey, pending.day)
        }
      } else if (st?.error && body.errorId === st.error.id && body.id === undefined && body.epoch === settingsEpoch) {
        st.status = 'idle'
        st.error = null
        changed = true
      }
      if (changed) notifySession(sid)
      sendJson(res, 200, { ok: true, ignored: !changed })
    })

    route('GET', '/composer-autocomplete/stats', async (_req, res) => {
      sendJson(res, 200, { ok: true, ...statsStore.summary() })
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

    route('GET', '/composer-autocomplete/prices', async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost')
      const result = await priceReference.getPrices({ refresh: url.searchParams.get('refresh') === '1' })
      sendJson(res, result.ok ? 200 : 502, result)
    })

    route('GET', '/composer-autocomplete/prices/match', async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost')
      const query = String(url.searchParams.get('q') || '').trim()
      if (!query) return sendJson(res, 400, { ok: false, error: 'QUERY_REQUIRED', candidates: [] })
      if (Array.from(query).length > 200) return sendJson(res, 400, { ok: false, error: 'QUERY_TOO_LONG', candidates: [] })
      const provider = String(url.searchParams.get('provider') || '').trim().slice(0, 120)
      const rawLimit = Number(url.searchParams.get('limit'))
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(10, Math.floor(rawLimit)) : 5
      const prices = await priceReference.getPrices({ refresh: url.searchParams.get('refresh') === '1' })
      const models = Array.isArray(prices.models) ? prices.models : []
      const meta = {
        source: prices.source, sourceUrl: prices.sourceUrl, currency: prices.currency, unit: prices.unit,
        fetchedAt: prices.fetchedAt, stale: Boolean(prices.stale),
      }
      if (!prices.ok && !models.length) {
        return sendJson(res, 502, {
          ok: false, error: prices.error || 'PRICE_FETCH_FAILED', candidates: [],
          query, provider: provider || 'auto', ...meta,
        })
      }
      const candidates = matchReferencePriceCandidates(models, provider, query, { limit })
      sendJson(res, 200, {
        ok: true, ...meta, ...(prices.error ? { error: prices.error } : {}),
        query, provider: provider || 'auto', keywords: modelQueryTokens(query, provider), candidates,
      })
    })

    route('GET', '/composer-autocomplete/fx', async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost')
      const result = await fxRate.getRate({ refresh: url.searchParams.get('refresh') === '1' })
      sendJson(res, result.ok ? 200 : 502, result)
    })

    route('GET', '/composer-autocomplete/models', async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost')
      const refresh = url.searchParams.get('refresh') === '1'
      const models = await modelResolver.listAvailableModels(refresh)
      sendJson(res, 200, {
        ok: true,
        provider: configStore.current.provider,
        model: configStore.current.model,
        models,
      })
    })

    route(['GET', 'POST'], '/composer-autocomplete/config', async (req, res, method) => {
      if (method === 'GET') {
        sendJson(res, 200, { ok: true, ...configView() })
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
      recordConfigWrite(body)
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
        config: result.config,
        reasoningEfforts: [...REASONING_EFFORTS],
        ...settings(),
      })
    })

    route('GET', '/composer-autocomplete/status', async (_req, res) => {
      const now = Date.now()
      const present = eventHub.sessions()
      for (const [sid, at] of presence) if (!eventHub.has(sid) && now - at < presenceTtlMs) present.push(sid)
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
          provider: cur.provider, model: cur.model, reasoningEffort: cur.reasoningEffort,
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
