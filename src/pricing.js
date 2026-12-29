/**
 * Online reference model prices from OpenRouter's public model catalog.
 * Values returned by OpenRouter are USD per token strings; this module converts
 * them to USD per million tokens and caches them on disk with a 24h TTL.
 * Reference prices never overwrite the user's own price settings on their own.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const DEFAULT_PRICE_SOURCE_URL = 'https://openrouter.ai/api/v1/models'
const DEFAULT_TTL_MS = 24 * 3600 * 1000

function perMillion(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0 || n > 1e4) return null
  return Number((n * 1e6).toFixed(4))
}

function normalizeEntry(item) {
  if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id) return null
  const prompt = perMillion(item.pricing?.prompt)
  const completion = perMillion(item.pricing?.completion)
  if (prompt === null || completion === null) return null
  const cacheRaw = item.pricing?.input_cache_read ?? item.pricing?.cache_read
  return {
    id: item.id,
    name: typeof item.name === 'string' && item.name ? item.name : item.id,
    prompt,
    completion,
    cacheRead: perMillion(cacheRaw),
  }
}

// Routing wrappers and generic catalog words that are not part of a model's
// identity. Date/build suffixes (1214, 20241022) are dropped during scoring so
// "deepseek-v4.1-flash-1214" and "DeepSeek V4.1 flash" find the same entry.
const ROUTING_TOKENS = new Set([
  'auto', 'openrouter', 'routing', 'router', 'group', 'proxy', 'default', 'latest', 'model', 'models', 'unknown', 'free',
])

/** Split a free-form model name into lowercase searchable keywords. */
export function modelNameTokens(value) {
  const text = String(value ?? '').normalize('NFKC').toLowerCase()
  const raw = text.match(/[\p{L}]+|\d+(?:\.\d+)*[a-z]?/gu) || []
  const out = []
  for (const token of raw) {
    if (token === 'v' || ROUTING_TOKENS.has(token)) continue
    if (/^\d{4}$/.test(token) || /^\d{8}$/.test(token)) continue
    out.push(token)
  }
  return out
}

function uniqueTokens(value) {
  return [...new Set(modelNameTokens(value))]
}

/** Effective keywords used for matching, excluding the caller's provider tokens. */
export function modelQueryTokens(query, provider) {
  const all = uniqueTokens(query)
  const providerTokens = new Set(modelNameTokens(provider))
  const effective = all.filter(t => !providerTokens.has(t))
  return effective.length ? effective : all
}

function compactName(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

// The catalog is treated as an immutable snapshot: price refreshes replace the
// models array, so a WeakMap keyed by the array rebuilds automatically and
// tokenization of all model names happens once per catalog instead of once per
// query. Kept weak so discarded catalogs can be collected.
const catalogIndexes = new WeakMap()

function buildCatalogIndex(models) {
  const entries = []
  for (const model of models) {
    if (!model || typeof model.id !== 'string' || !model.id) continue
    const fields = []
    for (const field of [model.id, model.name]) {
      const tokens = uniqueTokens(field)
      if (!tokens.length) continue
      const set = new Set(tokens)
      fields.push({ set, size: set.size, compact: compactName(field) })
    }
    entries.push({ model, fields })
  }
  return entries
}

function catalogIndexFor(models) {
  let entries = catalogIndexes.get(models)
  if (!entries) {
    entries = buildCatalogIndex(models)
    catalogIndexes.set(models, entries)
  }
  return entries
}

function scoreModel(queryTokens, queryCompact, entry, provider) {
  const model = entry.model
  let best = null
  for (const field of entry.fields) {
    const matched = queryTokens.filter(t => field.set.has(t))
    if (!matched.length) continue
    const coverage = matched.length / queryTokens.length
    if (coverage < 0.5) continue
    const precision = matched.length / field.size
    let score = 0.75 * coverage + 0.25 * precision
    const fieldCompact = field.compact
    if (fieldCompact && fieldCompact === queryCompact) score = 1
    else if (fieldCompact.length >= 6 && queryCompact.length >= 6) {
      if (fieldCompact.includes(queryCompact)) score = Math.min(1, score + 0.08)
      else if (queryCompact.includes(fieldCompact)) score = Math.min(1, score + 0.05)
    }
    if (!best || score > best.score) best = { score, matchedTokens: matched }
  }
  if (best && provider && String(provider).toLowerCase() !== 'auto' &&
      String(model.id).toLowerCase().startsWith(String(provider).toLowerCase() + '/')) {
    best.score = Math.min(1, best.score + 0.05)
  }
  return best
}

/**
 * Rank catalog entries against a free-form model name. Tolerates routing
 * prefixes ("magpie/auto/..."), vendor prefixes and date/build suffixes.
 * Returns the top candidates so the user can pick one; never throws.
 */
export function matchReferencePriceCandidates(models, provider, query, options = {}) {
  if (!Array.isArray(models)) return []
  const text = String(query ?? '').trim()
  if (!text) return []
  const queryTokens = modelQueryTokens(text, provider)
  if (!queryTokens.length) return []
  const queryCompact = compactName(text)
  const rawLimit = Number(options.limit)
  const limit = Math.max(1, Math.min(20, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 5))
  const scored = []
  for (const entry of catalogIndexFor(models)) {
    const best = scoreModel(queryTokens, queryCompact, entry, provider)
    if (!best) continue
    scored.push({
      ...entry.model,
      score: Math.round(best.score * 1000) / 1000,
      matchedTokens: best.matchedTokens,
    })
  }
  scored.sort((a, b) => b.score - a.score || String(a.id).localeCompare(String(b.id)))
  return scored.slice(0, limit)
}

/** Best fuzzy match for a route. Kept for callers that only need the top hit. */
export function matchReferencePrice(models, provider, model) {
  return matchReferencePriceCandidates(models, provider, model, { limit: 1 })[0] || null
}

export function createPriceReference(options = {}) {
  const {
    fetchImpl = (...args) => globalThis.fetch(...args),
    sourceUrl = DEFAULT_PRICE_SOURCE_URL,
    cacheFile = path.join(os.homedir(), '.dsh', 'composer-autocomplete-prices.json'),
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = 8000,
    warn = () => {},
  } = options

  const defaultPath = cacheFile
  let cache = null // { at, models }
  let loadedDisk = false
  let inflight = null
  let activeAbort = null
  let saveSeq = 0
  let pendingSave = Promise.resolve()

  function persist() {
    if (!defaultPath || !cache) return
    const target = defaultPath
    const tmp = target + '.tmp-' + process.pid + '-' + (++saveSeq)
    const payload = JSON.stringify({ version: 1, at: cache.at, models: cache.models })
    // Commit snapshots in request order so late writes cannot roll back a refresh.
    pendingSave = pendingSave
      .then(() => fs.promises.mkdir(path.dirname(target), { recursive: true }))
      .then(() => fs.promises.writeFile(tmp, payload, { mode: 0o600 }))
      .then(() => fs.promises.rename(tmp, target))
      .catch(() => {
        fs.promises.unlink(tmp).catch(() => {})
        warn('reference price cache could not be written', { code: 'PRICE_CACHE_WRITE_FAILED' })
      })
  }

  function loadDisk() {
    if (loadedDisk) return
    loadedDisk = true
    if (!defaultPath) return
    try {
      const raw = JSON.parse(fs.readFileSync(defaultPath, 'utf8'))
      if (raw && Number.isFinite(raw.at) && Array.isArray(raw.models) && raw.models.length) {
        const models = raw.models.map(m => {
          if (!m || typeof m.id !== 'string') return null
          const prompt = perMillion(m.prompt === null ? null : m.prompt / 1e6)
          const completion = perMillion(m.completion === null ? null : m.completion / 1e6)
          if (prompt === null || completion === null) return null
          return { id: m.id, name: String(m.name || m.id), prompt, completion, cacheRead: perMillion(m.cacheRead === null || m.cacheRead === undefined ? null : m.cacheRead / 1e6) }
        }).filter(Boolean)
        if (models.length) cache = { at: raw.at, models }
      }
    } catch { /* no cache on disk yet */ }
  }

  function snapshot(c, extra = {}) {
    return {
      ok: true,
      source: 'openrouter',
      sourceUrl,
      currency: 'USD',
      unit: 'per-1M-tokens',
      fetchedAt: c.at,
      stale: Boolean(extra.stale),
      ...(extra.error ? { error: extra.error } : {}),
      models: c.models,
    }
  }

  async function fetchFromSource() {
    const controller = new AbortController()
    activeAbort = controller
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    if (typeof timer.unref === 'function') timer.unref()
    try {
      const res = await fetchImpl(sourceUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
        cache: 'no-store',
      })
      if (!res || !res.ok) throw new Error('price source HTTP error')
      const body = await res.json()
      const list = Array.isArray(body?.data) ? body.data : null
      if (!list) throw new Error('price source payload invalid')
      const models = list.map(normalizeEntry).filter(Boolean)
      if (!models.length) throw new Error('price source returned no usable prices')
      cache = { at: Date.now(), models }
      persist()
      return snapshot(cache)
    } finally {
      clearTimeout(timer)
      if (activeAbort === controller) activeAbort = null
    }
  }

  async function getPrices({ refresh = false } = {}) {
    loadDisk()
    const fresh = cache && Date.now() - cache.at < ttlMs
    if (fresh && !refresh) return snapshot(cache)
    if (inflight) return inflight
    const run = (async () => {
      try {
        return await fetchFromSource()
      } catch {
        if (cache && cache.models.length) return snapshot(cache, { stale: true, error: 'PRICE_FETCH_FAILED' })
        return { ok: false, source: 'openrouter', currency: 'USD', fetchedAt: 0, stale: true, error: 'PRICE_FETCH_FAILED', models: [] }
      }
    })()
    inflight = run
    try {
      return await run
    } finally {
      if (inflight === run) inflight = null
    }
  }

  function dispose() {
    try { activeAbort?.abort() } catch { /* ignore */ }
  }

  return { getPrices, dispose, flush: () => pendingSave }
}
