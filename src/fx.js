/**
 * USD→CNY reference exchange rate from public no-key endpoints.
 * The rate is cached on disk with a short TTL; an offline fetch falls back to
 * the last cached rate and marks it stale. This is a display/reference rate
 * for converting the user's own price drafts, never an executed transaction.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const DEFAULT_FX_SOURCE_URL = 'https://open.er-api.com/v6/latest/USD'
export const DEFAULT_FX_FALLBACK_URL = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY'
const DEFAULT_TTL_MS = 3600 * 1000
const DEFAULT_TIMEOUT_MS = 6000
const BASE = 'USD'
const QUOTE = 'CNY'

function validRate(value) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 && n <= 1000 ? n : null
}

function sourceName(url) {
  try { return new URL(url).hostname } catch { return 'unknown' }
}

/** Parse the two supported public payload shapes into a USD→CNY rate. */
export function parseFxPayload(body) {
  if (!body || typeof body !== 'object') return null
  const rates = body.rates
  if (!rates || typeof rates !== 'object') return null
  // open.er-api.com: { result: 'success', base_code: 'USD', rates: { CNY }, time_last_update_unix }
  if (body.base_code === BASE) {
    const rate = validRate(rates[QUOTE])
    if (rate === null) return null
    const updated = Number(body.time_last_update_unix)
    return { rate, providerUpdatedAt: Number.isFinite(updated) && updated > 0 ? updated * 1000 : 0 }
  }
  // frankfurter.dev: { base: 'USD', date: 'YYYY-MM-DD', rates: { CNY } }
  if (body.base === BASE) {
    const rate = validRate(rates[QUOTE])
    if (rate === null) return null
    const date = typeof body.date === 'string' ? Date.parse(body.date) : NaN
    return { rate, providerUpdatedAt: Number.isFinite(date) ? date : 0 }
  }
  return null
}

export function createFxRate(options = {}) {
  const {
    fetchImpl = (...args) => globalThis.fetch(...args),
    sourceUrl = DEFAULT_FX_SOURCE_URL,
    fallbackUrl = DEFAULT_FX_FALLBACK_URL,
    cacheFile = path.join(os.homedir(), '.dsh', 'composer-autocomplete-fx.json'),
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    warn = () => {},
  } = options

  const defaultPath = cacheFile
  let cache = null // { at, rate, source, sourceUrl, providerUpdatedAt }
  let loadedDisk = false
  let inflight = null
  let activeAbort = null
  let saveSeq = 0
  let pendingSave = Promise.resolve()
  let disposed = false

  function snapshot(c, extra = {}) {
    return {
      ok: true, base: BASE, quote: QUOTE, rate: c.rate, source: c.source, sourceUrl: c.sourceUrl,
      providerUpdatedAt: c.providerUpdatedAt || 0, fetchedAt: c.at, stale: Boolean(extra.stale),
      ...(extra.error ? { error: extra.error } : {}),
    }
  }

  function persist() {
    if (!defaultPath || !cache) return
    const target = defaultPath
    const tmp = target + '.tmp-' + process.pid + '-' + (++saveSeq)
    const payload = JSON.stringify({
      version: 1, at: cache.at, base: BASE, quote: QUOTE, rate: cache.rate,
      source: cache.source, sourceUrl: cache.sourceUrl, providerUpdatedAt: cache.providerUpdatedAt,
    })
    // Commit snapshots in request order so late writes cannot roll back a refresh.
    pendingSave = pendingSave
      .then(() => fs.promises.mkdir(path.dirname(target), { recursive: true }))
      .then(() => fs.promises.writeFile(tmp, payload, { mode: 0o600 }))
      .then(() => fs.promises.rename(tmp, target))
      .catch(() => {
        fs.promises.unlink(tmp).catch(() => {})
        warn('exchange rate cache could not be written', { code: 'FX_CACHE_WRITE_FAILED' })
      })
  }

  function loadDisk() {
    if (loadedDisk) return
    loadedDisk = true
    if (!defaultPath) return
    try {
      const raw = JSON.parse(fs.readFileSync(defaultPath, 'utf8'))
      const rate = validRate(raw?.rate)
      if (raw && Number.isFinite(raw.at) && rate !== null &&
          (raw.base === undefined || raw.base === BASE) && (raw.quote === undefined || raw.quote === QUOTE)) {
        cache = {
          at: raw.at, rate, source: String(raw.source || 'cache'), sourceUrl: String(raw.sourceUrl || ''),
          providerUpdatedAt: Number(raw.providerUpdatedAt) || 0,
        }
      }
    } catch { /* no cache on disk yet */ }
  }

  async function fetchOne(url) {
    const controller = new AbortController()
    activeAbort = controller
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    if (typeof timer.unref === 'function') timer.unref()
    try {
      const res = await fetchImpl(url, {
        method: 'GET',
        signal: controller.signal,
        headers: { accept: 'application/json' },
      })
      if (!res || !res.ok) throw new Error('fx source HTTP error')
      const parsed = parseFxPayload(await res.json())
      if (!parsed) throw new Error('fx source payload invalid')
      return { ...parsed, source: sourceName(url), sourceUrl: url }
    } finally {
      clearTimeout(timer)
      if (activeAbort === controller) activeAbort = null
    }
  }

  async function fetchFromSources() {
    const urls = [sourceUrl, fallbackUrl].filter((url, index, list) =>
      typeof url === 'string' && url && list.indexOf(url) === index)
    let lastError = null
    for (const url of urls) {
      if (disposed) break
      try {
        return await fetchOne(url)
      } catch (err) {
        lastError = err
      }
    }
    throw lastError || new Error('no fx source available')
  }

  async function getRate({ refresh = false } = {}) {
    loadDisk()
    const fresh = cache && Date.now() - cache.at < ttlMs
    if (fresh && !refresh) return snapshot(cache)
    if (inflight) return inflight
    const run = (async () => {
      try {
        const next = await fetchFromSources()
        cache = { at: Date.now(), ...next }
        persist()
        return snapshot(cache)
      } catch {
        if (cache) return snapshot(cache, { stale: true, error: 'FX_FETCH_FAILED' })
        return {
          ok: false, base: BASE, quote: QUOTE, rate: null, source: '', sourceUrl,
          providerUpdatedAt: 0, fetchedAt: 0, stale: true, error: 'FX_FETCH_FAILED',
        }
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
    disposed = true
    try { activeAbort?.abort() } catch { /* ignore */ }
  }

  return { getRate, dispose, flush: () => pendingSave }
}
