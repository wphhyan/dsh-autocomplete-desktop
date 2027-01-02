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

import { randomUUID } from 'node:crypto'
import { createConfigStore, DEFAULTS } from './src/config.js'
import {
  CONTEXT_TURNS_MAX,
  CONTEXT_TURNS_MIN,
  formatVariantKey,
  REASONING_EFFORTS,
} from './src/contract.js'
import { createPreferences } from './src/preferences.js'
import { createPrivateSessions } from './src/private-sessions.js'
import { createEventHub } from './src/events.js'
import { createModelResolver } from './src/models.js'
import { conditionalJson, createRouter, readJsonBody, sendJson } from './src/http.js'
import { registerCatalogRoutes } from './src/catalog-routes.js'
import { createPredictor, errorFields, pickPredictionEffort } from './src/predictor.js'
import { createSessionManager } from './src/sessions.js'
import {
  cleanSuggestion,
  detectPrimaryLanguage,
  parsePrediction,
  PROMPT_VERSION,
} from './src/prompt.js'
import {
  analyzeProvenance,
  clampContextTurns,
  isValidContextTurns,
  pickLastExchange,
  pickRecentExchanges,
  pickSessionModel,
} from './src/provenance.js'
import { createStatsStore } from './src/stats.js'

export {
  analyzeProvenance,
  clampContextTurns,
  cleanSuggestion,
  detectPrimaryLanguage,
  parsePrediction,
  pickLastExchange,
  pickPredictionEffort,
  pickRecentExchanges,
  pickSessionModel,
  PROMPT_VERSION,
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
  let learningEpoch = 0
  let idSeq = 0
  const settingsEpoch = randomUUID()
  const settings = () => ({
    settingsReady, settingsEpoch, settingsRevision,
    enabled, predictOnOpen, contextTurns, memory: memoryEnabled,
  })

  // Whitelist metadata. Never forward provider error bodies or local paths.
  function report(level, message, detail = {}) {
    try {
      const logger = ctx.logger
      const write = logger?.[level] ?? logger?.debug
      const safe = {}
      for (const key of ['outcome', 'modelCalls', 'latencyMs', 'variant', 'chars', 'source', 'contextTurns', 'provider', 'model', 'code', 'filterRule', 'redactions']) {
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
  const learningEnabled = () => configStore.current.personalization && !configStore.readError
  const statsStore = createStatsStore(cfg, {
    promptVersion: PROMPT_VERSION,
    configUnreadable: () => Boolean(configStore.readError),
    getDefaultVariant: () => variantKeyFor(),
    isDisposed: () => disposed,
    warn,
  })
  const modelResolver = createModelResolver(ctx, () => configStore.current)

  let sessions = null
  let predictor = null
  const eventHub = createEventHub({
    heartbeatMs: 3500,
    onHeartbeat: (sid) => {
      sessions.retryPendingHistory(sid)
      return sessions.suggestionPayloadFor(sid)
    },
  })
  const notifySession = (sid) => eventHub.emitSession(sid, sessions.suggestionPayloadFor(sid))
  const notifyAllSessions = () => eventHub.emitAll(sid => {
    // A settings window can have no composer of its own. Reconcile each
    // subscribed session just as a fresh polling request would.
    sessions.syncSession(sid)
    return sessions.suggestionPayloadFor(sid)
  })

  sessions = createSessionManager({
    ctx, privacy, preferences, statsStore, eventHub,
    presenceTtlMs, maxStoredExchanges: MAX_STORED_EXCHANGES, memoryChars, memoryRounds,
    getEnabled: () => enabled,
    getPredictOnOpen: () => predictOnOpen,
    getContextTurns: () => contextTurns,
    getMemoryEnabled: () => memoryEnabled,
    isDisposed: () => disposed,
    getSettings: settings,
    getLearningEpoch: () => learningEpoch,
    learningEnabled,
    variantKeyFor,
    getPredictor: () => predictor,
    warn,
  })

  predictor = createPredictor({
    ctx, configStore, statsStore, preferences, modelResolver, sessions,
    maxOutputTokens, maxSuggestionChars, maxInputChars, memoryChars, memoryRounds,
    getEnabled: () => enabled,
    getContextTurns: () => contextTurns,
    getMemoryEnabled: () => memoryEnabled,
    isDisposed: () => disposed,
    getLearningEpoch: () => learningEpoch,
    learningEnabled,
    variantKeyFor,
    nextId: () => ++idSeq,
    notifySession,
    log,
    warn,
  })

  // One Host owns all windows. Keep the last write to each logical field,
  // not a history of values. A provider and its model form one route.
  let configRevision = 0
  let lastReplace = 0
  const configWrites = new Map()
  function configKeys(body) {
    return Object.keys(body).filter(key => Object.hasOwn(configStore.current, key))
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

  function invalidateLearning() {
    learningEpoch++
    sessions.clearAll(true)
    settingsRevision++
    eventHub.emitAll(sid => sessions.suggestionPayloadFor(sid))
  }

  // ---- same-origin routes used by the Client half ----------------------------

  function registerRoutes(disposers) {
    const webServer = ctx.webServer ?? (typeof ctx.get === 'function' ? ctx.get('webServer') : null)
    if (!webServer || typeof webServer.register !== 'function') {
      warn('webServer service is unavailable; HTTP routes were not registered')
      return
    }
    const route = createRouter(webServer, disposers)
    const validSessionId = (sid) => typeof sid === 'string' && sid.trim().length > 0 && sid.length <= 4096 && !/[\u0000-\u001f\u007f]/.test(sid)

    // Reading toolbar state must never count as an active composer.
    route('GET', '/composer-autocomplete/session-state', async (req, res) => {
      const sid = new URL(req.url || '/', 'http://localhost').searchParams.get('sessionId')
      if (!validSessionId(sid)) return sendJson(res, 400, { ok: false, error: 'sessionId is required' })
      sendJson(res, 200, { ok: true, ...settings(), ...sessions.sessionFlags(sid) })
    })

    route('GET', '/composer-autocomplete/suggestion', async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost')
      const sid = url.searchParams.get('sessionId') || ''
      if (!validSessionId(sid)) { sendJson(res, 400, { ok: false, error: 'sessionId is required' }); return }
      sessions.touchPresence(sid)
      sessions.syncSession(sid)
      sendJson(res, 200, sessions.suggestionPayloadFor(sid))
    })

    route('GET', '/composer-autocomplete/events', async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost')
      const sid = url.searchParams.get('sessionId') || ''
      if (!validSessionId(sid)) { sendJson(res, 400, { ok: false, error: 'sessionId is required' }); return }
      eventHub.subscribe(sid, req, res, sessions.suggestionPayloadFor(sid))
      sessions.syncSession(sid)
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
        if (!next || changedContext) sessions.clearAll()
        if (!next) {
          sessions.presence.clear()
          sessions.pausedSessions.clear()
          for (const [id, old] of sessions.states) {
            if (old.sessionModel) sessions.states.set(id, {
              ...sessions.newState(), sessionModel: old.sessionModel, liveOnly: old.liveOnly, initialized: old.liveOnly,
            })
            else sessions.states.delete(id)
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
      const st = sessions.states.get(body?.sessionId)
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
      const st = sessions.states.get(body?.sessionId)
      const pending = st?.pendingChoice
      const valid = pending && !pending.resolved && st.suggestion?.id === body.id &&
        pending.suggestionId === body.id && body.epoch === settingsEpoch
      if (valid) sessions.markShown(pending)
      sendJson(res, 200, { ok: true, ignored: !valid })
    })

    route('POST', '/composer-autocomplete/provenance', async (req, res) => {
      const body = await readJsonBody(req)
      const sid = typeof body?.sessionId === 'string' ? body.sessionId : ''
      if (!validSessionId(sid)) { sendJson(res, 400, { ok: false, error: 'sessionId is required' }); return }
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
      const st = sessions.states.get(sid)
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
          } else if (pending.dismissed) sessions.dismissChoice(pending)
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
      sessions.markShown(pending)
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
      if (!body.privateSession && body.privacyRevision !== (sessions.privacyRevisions.get(sid) ?? 0)) {
        return sendJson(res, 409, { ok: false, error: 'STALE_PRIVACY', ...settings(), ...sessions.sessionFlags(sid) })
      }
      const changing = sessions.isPrivate(sid) !== body.privateSession || sessions.temporaryPrivate.has(sid)
      const saved = !privacy.readError && (!changing || privacy.setPrivate(sid, body.privateSession))
      if (changing || body.privateSession || !saved) {
        if (saved) sessions.temporaryPrivate.delete(sid)
        else if (!privacy.readError) sessions.temporaryPrivate.add(sid)
        // Removing the state also invalidates asynchronous history reads,
        // old Tab receipts, timing IDs, and unfinished turns in every window.
        for (const [id, st] of sessions.states) {
          if (id !== sid && !privacy.readError) continue
          sessions.cancelPending(st)
          sessions.states.delete(id)
        }
        settingsRevision++
        if (privacy.readError) eventHub.emitAll(id => sessions.suggestionPayloadFor(id))
        else {
          if (body.privateSession || !saved) sessions.privacyRevisions.set(sid, settingsRevision)
          else sessions.privacyRevisions.delete(sid)
          notifySession(sid)
        }
      }
      sendJson(res, saved ? 200 : 503, {
        ...sessions.suggestionPayloadFor(sid), ok: saved,
        ...(!saved ? { error: privacy.readError || privacy.lastSaveError || 'PRIVACY_WRITE_FAILED' } : {}),
      })
    })

    route('POST', '/composer-autocomplete/pause', async (req, res) => {
      const body = await readJsonBody(req)
      const sid = body?.sessionId
      if (!validSessionId(sid) || typeof body.paused !== 'boolean') {
        return sendJson(res, 400, { ok: false, error: 'INVALID_PAUSE' })
      }
      if (!enabled || body.epoch !== settingsEpoch) {
        return sendJson(res, 409, { ok: false, error: 'STALE_SESSION' })
      }
      if (sessions.pausedSessions.has(sid) !== body.paused) {
        if (body.paused) {
          sessions.setPaused(sid, true)
          const st = sessions.states.get(sid)
          if (st) {
            st.learningEpoch = null
            sessions.cancelPending(st)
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
          sessions.setPaused(sid, false)
        }
        settingsRevision++
        if (!body.paused) {
          const st = sessions.states.get(sid)
          if (st) predictor.maybeGenerate(sid, st)
        }
        notifySession(sid)
      }
      sendJson(res, 200, sessions.suggestionPayloadFor(sid))
    })

    route('POST', '/composer-autocomplete/dismiss', async (req, res) => {
      const body = await readJsonBody(req)
      const sid = typeof body?.sessionId === 'string' ? body.sessionId : ''
      if (!validSessionId(sid)) { sendJson(res, 400, { ok: false, error: 'sessionId is required' }); return }
      const st = sessions.states.get(sid)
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
        sessions.dismissChoice(st.pendingChoice)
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
      for (const [sid, st] of sessions.states) {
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
      if (statsStore.persistent && (!saved || !saved.ok)) {
        sendJson(res, 500, { ok: false, error: 'STATS_WRITE_FAILED', persisted: false, ...statsStore.summary() })
        return
      }
      // Do not let an outstanding prepareCall or fallback reserve a fresh
      // allowance on behalf of a prediction from before the reset.
      for (const [sid, st] of sessions.states) {
        if (st.status !== 'generating') continue
        sessions.cancelPending(st)
        notifySession(sid)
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

    registerCatalogRoutes(route, { modelResolver, configStore })

    route('POST', '/composer-autocomplete/test', async (_req, res) => {
      const result = await predictor.testPrediction()
      sendJson(res, result.error === 'CONFIG_READ_FAILED' ? 503 : 200, result)
    })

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
      recordConfigWrite(body)
      if (enablingRedaction && result.config.redactSecrets) {
        sessions.clearAll()
        settingsRevision += 1
        notifyAllSessions()
      }
      if (wasLearning !== result.config.personalization) invalidateLearning()
      if (result.modelChanged) {
        sessions.clearAll()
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
      const present = eventHub.sessions().filter(sid => !sessions.isPrivate(sid))
      for (const [sid, at] of sessions.presence) if (!eventHub.has(sid) && now - at < presenceTtlMs && !sessions.isPrivate(sid)) present.push(sid)
      const list = []
      for (const [sid, st] of sessions.states) {
        if (sessions.isPrivate(sid)) continue
        list.push({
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
          timeoutMs: cur.timeoutMs, maxCandidates: cur.maxCandidates,
          statsPersistent: statsStore.persistent, configPersistent: configStore.persistent,
        },
        present, sessions: list,
      })
    })
  }

  const disposers = []
  const dispose = () => {
    if (disposed) return
    disposed = true
    eventHub.closeAll()
    predictor.dispose?.()
    sessions.dispose()
    preferences.flush()
    statsStore.flush()
    for (const d of disposers.reverse()) { try { if (typeof d === 'function') d() } catch { /* ignore */ } }
  }
  try {
    if (typeof ctx.on === 'function') disposers.push(ctx.on('session/event', sessions.onSessionEvent))
    registerRoutes(disposers)
    return dispose
  } catch (err) {
    dispose()
    throw err
  }
}
