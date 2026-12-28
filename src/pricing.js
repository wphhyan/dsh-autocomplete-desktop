/**
 * Online reference model prices from OpenRouter's public model catalog.
 * Values returned by OpenRouter are USD per token strings; this module converts
 * them to USD per million tokens and caches them on disk with a 24h TTL.
 * Reference prices never overwrite the user's own price settings on their own.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const DEFAULT_PRICE_SOURCE_URL = 'https://openrouter.ai/api/v1/models'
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

/** Match a provider/model route against reference entries. Exact matches only (plus catalog prefix alias). */
export function matchReferencePrice(models, provider, model) {
  if (!Array.isArray(models) || typeof model !== 'string' || !model || model.toLowerCase() === 'auto') return null
  const wantModel = model.toLowerCase()
  const wantProvider = typeof provider === 'string' && provider.toLowerCase() !== 'auto' ? provider.toLowerCase() : ''
  const segment = id => String(id).toLowerCase().split('/').pop()
  const candidates = models.filter((m) => {
    const id = m.id.toLowerCase()
    return id === wantModel || (wantProvider && id === wantProvider + '/' + wantModel) || segment(id) === wantModel
  })
  if (!candidates.length) return null
  if (wantProvider) {
    const exactRoute = candidates.find(m => m.id.toLowerCase() === wantProvider + '/' + wantModel)
    if (exactRoute) return exactRoute
    const samePrefix = candidates.find(m => m.id.toLowerCase().startsWith(wantProvider + '/'))
    if (samePrefix) return samePrefix
  }
  return candidates[0]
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

  function persist() {
    if (!defaultPath || !cache) return
    const target = defaultPath
    const tmp = target + '.tmp-' + process.pid + '-' + (++saveSeq)
    const payload = JSON.stringify({ version: 1, at: cache.at, models: cache.models })
    fs.promises.mkdir(path.dirname(target), { recursive: true })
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
      sourceUrl: DEFAULT_PRICE_SOURCE_URL,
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

  return { getPrices, dispose, matchReferencePrice: (provider, model) => matchReferencePrice(cache?.models || [], provider, model) }
}
