/**
 * Prediction execution loop: candidate resolution, streaming, hard timeouts,
 * post-filtering, abstention accounting and error normalization.
 */

import { randomUUID } from 'node:crypto'
import { predictionPlan } from './config.js'
import {
  buildPredictionInput,
  classifyPrediction,
  handsFloorToPredictor,
  matchContextFilter,
  predictionPrompt,
} from './prompt.js'
import { localDayKey } from './stats.js'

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
export function providerErrorCode(err) {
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

export function errorFields(error) {
  return {
    error: error?.code ?? null, errorId: error?.id ?? null, errorModel: error?.model ?? null,
    ...(error?.timeout && { timeout: error.timeout }),
  }
}

export function createPredictor({
  ctx, configStore, statsStore, preferences, modelResolver, sessions,
  maxOutputTokens, maxSuggestionChars, maxInputChars, memoryChars, memoryRounds,
  getEnabled, getContextTurns, getMemoryEnabled, isDisposed,
  getLearningEpoch, learningEnabled, variantKeyFor, nextId, notifySession, log, warn,
}) {
  const activeTests = new Set()
  let inFlightTest = null

  function raceTimeout(promise, ms, signal, onTimeout) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(Object.assign(new Error('aborted'), { code: 'ABORTED' }))
        return
      }
      let settled = false
      const done = (fn, value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (signal) signal.removeEventListener('abort', onAbort)
        fn(value)
      }
      const onAbort = () => done(reject, Object.assign(new Error('aborted'), { code: 'ABORTED' }))
      const timer = setTimeout(() => {
        try { onTimeout?.() } catch { /* ignore */ }
        done(reject, Object.assign(new Error('timeout'), { code: 'TIMEOUT' }))
      }, Math.max(0, ms))
      if (typeof timer.unref === 'function') timer.unref()
      if (signal) signal.addEventListener('abort', onAbort, { once: true })
      Promise.resolve(promise).then(v => done(resolve, v), e => done(reject, e))
    })
  }

  async function runCandidateChain({
    sessionModel, plan, timeoutMs, maxCandidates, deadline, signal,
    input, system, isActive, onCandidate, onFallbackSkip, onCatalogError, beforeStream, onUsage, onAttempt, onFailure,
  }) {
    const candidates = modelResolver.buildKnownCandidates(sessionModel)
    const authFailedProviders = new Set()
    let attempted = 0
    let catalogLoaded = false
    const minFallbackMs = timeoutMs >= 3000 ? 2500 : Math.floor(timeoutMs * 0.25)

    for (let ci = 0; attempted < maxCandidates; ci += 1) {
      if (!isActive()) return { aborted: true }
      if (attempted > 0 && deadline - Date.now() < minFallbackMs) {
        onFallbackSkip?.()
        break
      }
      if (ci >= candidates.length) {
        if (catalogLoaded) break
        catalogLoaded = true
        onCandidate?.(null)
        let more = []
        try {
          more = await modelResolver.loadFallbackCandidates(candidates, deadline, signal, sessionModel)
        } catch (err) {
          if (!isActive()) return { aborted: true }
          if (attempted === 0) onCatalogError?.(err)
          else warn('fallback catalog lookup failed after candidate error', { code: providerErrorCode(err) })
          break
        }
        if (!isActive()) return { aborted: true }
        for (const cand of more) if (candidates.length < 4) candidates.push(cand)
        if (ci >= candidates.length) break
      }
      const cand = candidates[ci]
      if (authFailedProviders.has(cand.provider) && configStore.current.fallback === 'any') continue
      onCandidate?.(cand)
      attempted += 1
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
        if (!isActive()) return { aborted: true }
        if (attempted > 1 && deadline - Date.now() < minFallbackMs) break
        const options = {
          ...call.config,
          messages: [{ role: 'user', content: [{ type: 'text', text: input }] }],
          system,
          signal,
        }
        if (beforeStream) {
          const gate = beforeStream(cand, requestedEffort)
          if (gate) return gate
        }
        onAttempt?.()
        let raw = ''
        let finish = null
        for await (const chunk of call.stream(options)) {
          if (chunk?.type === 'usage') onUsage?.(chunk.usage)
          if (!isActive()) return { aborted: true }
          if (chunk?.type === 'text-delta') raw += chunk.text || ''
          else if (chunk?.type === 'finish') finish = chunk.reason
        }
        if (!isActive()) return { aborted: true }
        if (finish && typeof finish === 'object' && finish.kind !== 'stop' && finish.kind !== 'max-tokens') {
          if (providerErrorCode(finish) === 'AUTH_FAILED') authFailedProviders.add(cand.provider)
          onFailure(finish, cand)
          continue
        }
        return { aborted: false, cand, raw, finish, candidateCount: candidates.length }
      } catch (err) {
        if (!isActive()) return { aborted: true }
        if (providerErrorCode(err) === 'AUTH_FAILED') authFailedProviders.add(cand.provider)
        onFailure(err, cand)
      }
    }
    return { aborted: false, cand: null, candidateCount: candidates.length }
  }

  async function generate(st, sid) {
    const token = Symbol('prediction')
    const key = sessions.keyFor(st)
    const startedAt = Date.now()
    const generationStatsEpoch = statsStore.epoch
    const config = configStore.current
    const contextTurns = getContextTurns()
    const memoryEnabled = getMemoryEnabled()
    const plan = predictionPlan(config, st.exchanges.at(-1), contextTurns, maxInputChars, memoryEnabled)
    const sampleEpoch = learningEnabled() ? getLearningEpoch() : null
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
    let group = null
    let modelCalls = 0
    let redactions = 0
    let settled = false

    const settle = (outcome, reason, filterRule) => {
      if (settled) return
      settled = true
      const latencyMs = Date.now() - startedAt
      st.outcome = outcome
      st.outcomeAt = Date.now()
      st.lastLatencyMs = latencyMs
      if (generationStatsEpoch === statsStore.epoch) {
        statsStore.recordOutcome({
          outcome, latencyMs, variant, reason, filterRule, redactions, group,
          day: outcome === 'PREDICTED' ? st.suggestion.day : localDayKey(),
        })
      }
      log('prediction outcome', { outcome, latencyMs, variant, modelCalls, ...(filterRule ? { filterRule } : {}), ...(redactions > 0 ? { redactions } : {}) })
    }

    function fail(code, candidate = null) {
      st.token = null
      st.status = 'error'
      const model = candidate ? { provider: candidate.provider, model: candidate.model } : null
      st.error = { code, id: nextId(), model }
      if (code === 'TIMEOUT') {
        st.error.timeout = { ms: timeoutMs, fast: config.strategy === 'fast' }
      }
      settle(code === 'TIMEOUT' ? 'TIMEOUT' : 'ERROR')
      warn('prediction failed', { outcome: st.outcome, code, modelCalls })
      notifySession(sid)
    }

    function expire() {
      if (isDisposed() || st.token !== token) return
      st.timer = null
      st.abort = null
      if (currentCandidate === null && failure) fail(failure.code, failure.cand)
      else fail('TIMEOUT', currentCandidate)
      controller.abort()
    }

    const isCurrent = () => {
      if (isDisposed() || st.token !== token) return false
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

    const abstain = (reason, filterRule) => {
      st.token = null
      st.status = 'idle'
      st.abstained = true
      settle('ABSTAIN', reason, filterRule)
      notifySession(sid)
    }

    try {
      if (configStore.readError) return fail(configStore.readError)
      const latest = st.exchanges.at(-1)
      if (latest.provenance === 'reaction' || handsFloorToPredictor(latest.assistant)) return abstain('local')
      const { input, lang, redactions: redactedCount } = buildPredictionInput(st.exchanges, {
        ...plan, memoryChars, memoryRounds,
        redactSecrets: configStore.current.redactSecrets !== false,
      })
      redactions = redactedCount || 0
      const hint = sampleEpoch === getLearningEpoch() ? preferences.hint(lang) : ''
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
      let ticket = null
      const result = await raceTimeout(
        runCandidateChain({
          sessionModel, plan, timeoutMs, maxCandidates, deadline, signal,
          input, system, isActive: isCurrent,
          onCandidate: (cand) => { currentCandidate = cand },
          onFallbackSkip: () => warn('skipping fallback candidate due to low remaining timeout budget', { outcome: 'TIMEOUT', modelCalls }),
          onCatalogError: (err) => {
            const code = providerErrorCode(err)
            if (!failure || (code === 'TIMEOUT' && failure.code !== 'TIMEOUT')) failure = { code, cand: null }
          },
          beforeStream: (cand, requestedEffort) => {
            if (!sessions.isPresent(sid)) {
              sessions.cancelPending(st)
              if (!modelCalls) st.triedKey = ''
              return { aborted: true }
            }
            ticket = statsStore.reserve(variant, cand, requestedEffort)
            if (ticket.error) { fail(ticket.error, cand); return { aborted: true } }
            group = ticket.group
            return null
          },
          onAttempt: () => { modelCalls += 1 },
          // A provider may still return usage for an already dispatched,
          // cancelled call. The ticket rejects reports after a stats reset.
          onUsage: (u) => ticket?.usage(u),
          onFailure: noteFailure,
        }),
        Math.max(0, deadline - Date.now()),
        signal,
        expire,
      )
      if (result.aborted || !isCurrent()) return
      if (result.cand) {
        const { cand, raw, finish } = result
        const parsed = classifyPrediction(raw, maxSuggestionChars)
        st.resolved = { provider: cand.provider, model: cand.model, source: cand.source }
        if (finish?.kind === 'max-tokens') return abstain('truncated')
        if (parsed.abstained) return abstain(parsed.reason, parsed.filterRule)
        const contextRule = matchContextFilter(parsed.text, st.exchanges, contextTurns)
        if (contextRule) return abstain('filtered', contextRule)
        st.token = null
        const text = parsed.text
        const createdAt = Date.now()
        const day = localDayKey(createdAt)
        const suggestion = { id: nextId(), text, createdAt, variant, day, resolved: st.resolved }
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
        return
      }
      if (failure) return fail(failure.code, failure.cand)
      fail(result.candidateCount ? 'NO_RESULT' : 'NO_MODEL')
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
    if (isDisposed() || !getEnabled() || sessions.isPrivate(sid) || sessions.pausedSessions.has(sid) || !sessions.isPresent(sid)) return
    if (!st.completed) return
    const latest = Array.isArray(st.exchanges) ? st.exchanges[st.exchanges.length - 1] : null
    if (!latest || !latest.user.trim() || !latest.assistant.trim()) return
    const key = sessions.keyFor(st)
    if (st.status === 'generating') return
    if (st.triedKey === key) return
    st.firstUntil = 0
    void generate(st, sid)
  }

  function testPrediction() {
    if (configStore.readError) return Promise.resolve({ ok: false, error: configStore.readError, latencyMs: 0 })
    if (!ctx.llm || typeof ctx.llm.prepareCall !== 'function') {
      return Promise.resolve({ ok: false, error: 'LLM_UNAVAILABLE', latencyMs: 0 })
    }
    const config = configStore.current
    let sessionModel = null
    let latestEventAt = -1
    for (const [sid, st] of sessions.states.entries()) {
      if (sessions.isPrivate(sid)) continue
      const route = st.sessionModel ?? st.foldedModel
      if (!route) continue
      const at = Number(st.lastEventAt) || 0
      if (at >= latestEventAt) { latestEventAt = at; sessionModel = route }
    }
    if (!sessionModel && config.provider === 'auto' && config.fallback !== 'any') {
      return Promise.resolve({ ok: false, error: 'NO_SESSION_MODEL', latencyMs: 0 })
    }
    const testKey = JSON.stringify([
      config.provider, config.model, config.fallback, config.strategy,
      config.reasoningEffort, config.timeoutMs, config.maxCandidates, sessionModel,
    ])
    if (inFlightTest && inFlightTest.key === testKey) return inFlightTest.promise
    if (inFlightTest) {
      try { inFlightTest.controller.abort() } catch { /* ignore */ }
      inFlightTest = null
    }

    const startedAt = Date.now()
    const plan = predictionPlan(config, { user: '测试' }, 1, maxInputChars, false)
    const timeoutMs = Math.min(plan.timeoutMs, 15000)
    const maxCandidates = plan.maxCandidates
    const deadline = startedAt + timeoutMs
    const controller = new AbortController()
    activeTests.add(controller)
    let timedOut = false
    let currentCandidate = null
    const timer = setTimeout(() => {
      timedOut = true
      try { controller.abort() } catch { /* ignore */ }
    }, timeoutMs)
    const signal = controller.signal
    const isAlive = () => {
      if (isDisposed() || signal.aborted || timedOut) return false
      if (Date.now() < deadline) return true
      timedOut = true
      try { controller.abort() } catch { /* ignore */ }
      return false
    }
    const testResultError = (code, candidate = null) => ({
      ok: false,
      ...errorFields({
        code,
        model: candidate ? { provider: candidate.provider, model: candidate.model } : null,
        ...(code === 'TIMEOUT' ? { timeout: { ms: timeoutMs, fast: config.strategy === 'fast' } } : {}),
      }),
      latencyMs: Date.now() - startedAt,
    })
    let failure = null
    const noteFailure = (err, cand) => {
      const code = providerErrorCode(err)
      if (!failure || (code === 'TIMEOUT' && failure.code !== 'TIMEOUT')) failure = { code, cand }
    }
    const probeInput = '【最近一轮对话】\n用户[手打]：请确认模型连接正常。\n助手：已收到，请说明下一步需要检查的内容。\n用户下一句（拿不准就只写 NO_PREDICTION）：'
    const system = predictionPrompt('', 'zh', true)

    const promise = (async () => {
      try {
        const result = await raceTimeout(
          runCandidateChain({
            sessionModel, plan, timeoutMs, maxCandidates, deadline, signal,
            input: probeInput, system, isActive: isAlive,
            onCandidate: (cand) => { currentCandidate = cand },
            onCatalogError: (err) => {
              const code = providerErrorCode(err)
              if (!failure || (code === 'TIMEOUT' && failure.code !== 'TIMEOUT')) failure = { code, cand: null }
            },
            onFailure: noteFailure,
          }),
          Math.max(0, deadline - Date.now()),
          signal,
          () => {
            timedOut = true
            try { controller.abort() } catch { /* ignore */ }
          },
        )
        if (result.aborted || !isAlive()) {
          if (timedOut && currentCandidate === null && failure) return testResultError(failure.code, failure.cand)
          return testResultError(timedOut ? 'TIMEOUT' : 'PROVIDER_ERROR', currentCandidate)
        }
        if (result.cand) {
          const { cand, raw, finish } = result
          const parsed = classifyPrediction(raw, maxSuggestionChars)
          const abstained = finish?.kind === 'max-tokens' || parsed.abstained
          return {
            ok: true,
            outcome: abstained ? 'ABSTAIN' : 'PREDICTED',
            latencyMs: Date.now() - startedAt,
            resolved: { provider: cand.provider, model: cand.model, source: cand.source },
            preview: abstained ? null : parsed.text,
          }
        }
        if (failure) return testResultError(failure.code, failure.cand)
        return testResultError(result.candidateCount ? 'NO_RESULT' : 'NO_MODEL')
      } catch (err) {
        if (timedOut && currentCandidate === null && failure) return testResultError(failure.code, failure.cand)
        return testResultError(timedOut ? 'TIMEOUT' : providerErrorCode(err), currentCandidate)
      } finally {
        clearTimeout(timer)
        activeTests.delete(controller)
        if (inFlightTest?.controller === controller) inFlightTest = null
      }
    })()

    inFlightTest = { key: testKey, controller, promise }
    return promise
  }

  function dispose() {
    for (const ctrl of activeTests) { try { ctrl.abort() } catch { /* ignore */ } }
    activeTests.clear()
    inFlightTest = null
  }

  return { generate, maybeGenerate, testPrediction, dispose }
}
