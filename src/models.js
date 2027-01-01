/**
 * Helper-model catalog caching, ranking, and candidate resolution.
 */

function isAutoValue(value) {
  const s = String(value ?? '').trim().toLowerCase()
  return s === '' || s === 'auto'
}

// Only retain concrete route identifiers. A folded header may also contain
// tools, defaults and other request metadata that a predictor never needs.
export function sessionRoute(config) {
  const { provider, model } = config ?? {}
  if (typeof provider !== 'string' || typeof model !== 'string' ||
      isAutoValue(provider) || isAutoValue(model)) return null
  return { provider, model }
}

export function foldedRoute(session) {
  try { return sessionRoute(session?.requestHeader?.()?.config) }
  catch { return null } // Optional on older hosts and during session teardown.
}

// Heuristic for the automatic fallback: prefer light chat models, avoid
// non-text models (embeddings, speech, image generators, rerankers, ...).
function catalogScore(item) {
  const text = (item.id + ' ' + item.name).toLowerCase()
  let score = 0
  if (/(embed|rerank|moderation|whisper|tts|speech|audio|realtime|image|video|dall|flux|sora|imagen)/.test(text)) return -1000
  if (/(flash|mini|lite|light|small|haiku|nano|turbo|instant|fast)/.test(text)) score += 30
  if (/(^|[^a-z])chat([^a-z]|$)/.test(text)) score += 12
  if (/(reason|thinking|pro\b|opus|max\b|ultra|(?:^|[^a-z])(?:o1|o3|o4|r1)(?:[-_]|$))/.test(text)) score -= 12
  if (item.provider === 'deepseek-account') score += 4
  return score
}

function boundedCall(promise, ms = 1500, signal = null) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new Error('catalog lookup aborted')); return }
    let done = false
    let timer = null
    const onAbort = () => finish(reject, new Error('catalog lookup aborted'))
    const finish = (fn, value) => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (signal) signal.removeEventListener('abort', onAbort)
      fn(value)
    }
    timer = setTimeout(() => finish(reject, new Error('catalog lookup timed out')), Math.max(0, ms))
    if (signal) signal.addEventListener('abort', onAbort, { once: true })
    Promise.resolve(promise).then((v) => finish(resolve, v), (e) => finish(reject, e))
  })
}

const isCatalogTransient = (err, signal) =>
  Boolean(signal?.aborted) || /catalog lookup (timed out|aborted)/.test(String(err?.message || err))

const MAX_PROVIDER_CACHE = 64
const cacheTtl = (items) => (items.length ? 60000 : 15000)

export function createModelResolver(ctx, getActiveModel) {
  let catalogCache = null
  const providerCache = new Map()
  let reqCounter = 0
  let fullVersion = 0
  let globalInvalidateVersion = 0

  function getProviderCache(providerId, now) {
    const entry = providerCache.get(providerId)
    if (!entry || now >= entry.expires) return null
    providerCache.delete(providerId)
    providerCache.set(providerId, entry)
    return entry
  }

  function setProviderCache(providerId, items, expires, version) {
    if (version < globalInvalidateVersion) return
    fullVersion = Math.max(fullVersion, version)
    const prev = providerCache.get(providerId)
    if (prev && prev.version > version) return
    providerCache.delete(providerId)
    providerCache.set(providerId, { expires, items, version })
    while (providerCache.size > MAX_PROVIDER_CACHE) {
      const oldest = providerCache.keys().next().value
      providerCache.delete(oldest)
    }
  }

  async function loadModelCatalog(deadline = Date.now() + 1500, signal = null, forceRefresh = false, scope = null, parallel = false) {
    const now = Date.now()
    if (signal?.aborted || now >= deadline) return []
    if (!forceRefresh) {
      if (catalogCache && now < catalogCache.expires) {
        return scope ? catalogCache.items.filter(m => m.provider === scope) : catalogCache.items.slice()
      }
      const cached = scope && getProviderCache(scope, now)
      if (cached) return cached.items.slice()
    }
    // A full snapshot must not renew the TTL of a reused provider entry.
    let expires = Infinity
    const reqSeq = ++reqCounter
    if (forceRefresh) {
      catalogCache = null
      fullVersion = reqSeq
      if (scope) {
        setProviderCache(scope, [], 0, reqSeq)
      } else {
        globalInvalidateVersion = reqSeq
        providerCache.clear()
      }
    }
    const items = []
    let transient = false
    let failed = false
    const llm = ctx.llm
    const hasLlm = Boolean(llm && typeof llm.listProviders === 'function' && typeof llm.listModels === 'function')
    const budget = () => Math.min(1500, deadline - Date.now())
    if (hasLlm) {
      let providers = []
      if (signal?.aborted || budget() <= 0) return items
      try {
        providers = await boundedCall(llm.listProviders(), budget(), signal)
        if (!Array.isArray(providers)) return []
      } catch (err) {
        providers = []
        failed = true
        if (isCatalogTransient(err, signal)) transient = true
      }
      if (!failed && !transient) {
        const targets = providers.filter(p => typeof p?.id === 'string' && p.id && (!scope || p.id === scope))
        // Keep provider order for equal scores, independent of response order.
        const rows = new Array(targets.length)
        let next = 0
        const worker = async () => {
          while (next < targets.length) {
            if (signal?.aborted || budget() <= 0) { transient = true; failed = true; return }
            const index = next++
            const prov = targets[index]
            if (!forceRefresh) {
              const cachedProvider = getProviderCache(prov.id, Date.now())
              if (cachedProvider) {
                expires = Math.min(expires, cachedProvider.expires)
                rows[index] = cachedProvider.items
                continue
              }
            }
            try {
              const models = await boundedCall(llm.listModels(prov.id), budget(), signal)
              if (!Array.isArray(models)) { failed = true; continue }
              const provItems = []
              for (const m of models) {
                if (m && typeof m.id === 'string' && m.id) provItems.push({ provider: prov.id, id: m.id, name: String(m.name || m.id) })
              }
              rows[index] = provItems
              const until = Date.now() + cacheTtl(provItems)
              expires = Math.min(expires, until)
              if (!signal?.aborted) setProviderCache(prov.id, provItems, until, reqSeq)
            } catch (err) {
              failed = true
              if (isCatalogTransient(err, signal)) {
                transient = true
                // The host may keep running a timed-out call. Retire this lane
                // instead of adding another outstanding lookup during this scan.
                if (parallel) return
              }
            }
          }
        }
        if (parallel && targets.length > 1) await Promise.all([worker(), worker()])
        else await worker()
        for (const row of rows) if (row) items.push(...row)
        if (scope && !targets.length && !failed && !transient && !signal?.aborted) {
          setProviderCache(scope, [], Date.now() + cacheTtl([]), reqSeq)
        }
      }
    }
    if (transient && !items.length && !signal?.aborted) {
      throw Object.assign(new Error('catalog lookup timed out'), { code: 'TIMEOUT' })
    }
    if (!scope && hasLlm && !failed && !transient && !signal?.aborted) {
      if (reqSeq >= fullVersion) {
        fullVersion = reqSeq
        catalogCache = { items, expires: Math.min(expires, Date.now() + cacheTtl(items)) }
      }
    }
    return items
  }

  function buildKnownCandidates(sessionModel) {
    const { provider: activeProvider, model: activeModel, fallback } = getActiveModel()
    const autoP = isAutoValue(activeProvider)
    const autoM = isAutoValue(activeModel)
    const explicit = !autoP && !autoM
    const out = []
    const seen = new Set()
    const add = (provider, model, source) => {
      if (!provider || !model || out.length >= 4) return
      const k = provider + '\u0000' + model
      if (seen.has(k)) return
      seen.add(k)
      out.push({ provider, model, source })
    }
    if (explicit) add(activeProvider, activeModel, 'config')
    const sm = sessionModel
    if (sm) {
      const fits = (autoP || sm.provider === activeProvider) && (autoM || sm.model === activeModel)
      if (fits || (explicit && (fallback === 'any' || (fallback === 'same' && sm.provider === activeProvider)))) add(sm.provider, sm.model, 'session')
    }
    return out
  }

  async function loadFallbackCandidates(existing, deadline, signal, sessionModel) {
    const { provider: activeProvider, model: activeModel, fallback } = getActiveModel()
    const autoP = isAutoValue(activeProvider)
    const autoM = isAutoValue(activeModel)
    if (existing.length && fallback === 'strict') return []
    // A missing primary is not permission to send a transcript to the
    // highest-scoring provider. Also scope model-only overrides to this route.
    const provider = fallback === 'any' ? null : (autoP ? sessionModel?.provider : activeProvider)
    if (!provider && fallback !== 'any') return []
    const seen = new Set(existing.map((c) => c.provider + '\u0000' + c.model))
    const catalog = await loadModelCatalog(deadline, signal, false, provider)
    const ranked = catalog
      .filter((m) => (!provider || m.provider === provider) && (autoM || m.id === activeModel || fallback === 'any' || (!autoP && fallback === 'same')))
      .filter((m) => catalogScore(m) > -1000)
      .sort((a, b) => catalogScore(b) - catalogScore(a))
    const out = []
    for (const m of ranked) {
      const first = existing[0] || out[0]
      if (first && fallback === 'strict') break
      if (first && fallback === 'same' && m.provider !== first.provider) continue
      if (existing.length + out.length >= 4) break
      const k = m.provider + '\u0000' + m.id
      if (seen.has(k)) continue
      seen.add(k)
      out.push({ provider: m.provider, model: m.id, source: 'catalog' })
    }
    return out
  }

  async function listAvailableModels(refresh = false) {
    const catalog = await loadModelCatalog(Date.now() + 5000, null, refresh, null, true)
    return catalog
      .filter((m) => catalogScore(m) > -1000)
      .sort((a, b) => catalogScore(b) - catalogScore(a))
      .map((m) => ({ provider: m.provider, id: m.id, name: m.name }))
  }

  return {
    loadModelCatalog,
    buildKnownCandidates,
    loadFallbackCandidates,
    listAvailableModels,
  }
}
