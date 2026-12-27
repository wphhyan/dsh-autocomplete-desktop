/**
 * Defaults and persistent user-editable runtime config (~/.dsh/composer-autocomplete-config.json).
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const DEFAULTS = {
  provider: 'auto',
  model: 'auto',
  maxOutputTokens: 512,
  maxSuggestionChars: 120,
  maxInputChars: 3600,
  contextTurns: 3,
  memory: true,
  memoryChars: 600,
  memoryRounds: 6,
  timeoutMs: 25000,
  presenceTtlMs: 15000,
  priceInputPerM: 0,
  priceOutputPerM: 0,
  priceCacheReadPerM: 0,
  currency: '¥',
}

export function normalizeConfigId(value) {
  const s = String(value ?? '').trim()
  return !s || s.toLowerCase() === 'auto' ? 'auto' : s
}

export function normalizePrice(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 && n <= 1e6 ? n : fallback
}

export function normalizeCurrency(value, fallback = DEFAULTS.currency) {
  const s = typeof value === 'string' ? value.trim() : ''
  return s && Array.from(s).length <= 8 ? s : fallback
}

export function createConfigStore(cfg, { warn }) {
  const policies = ['strict', 'same', 'any']
  const base = {
    fallback: policies.includes(cfg.fallback) ? cfg.fallback : 'strict',
    provider: normalizeConfigId(cfg.provider),
    model: normalizeConfigId(cfg.model),
    priceInputPerM: normalizePrice(cfg.priceInputPerM, 0),
    priceOutputPerM: normalizePrice(cfg.priceOutputPerM, 0),
    priceCacheReadPerM: normalizePrice(cfg.priceCacheReadPerM, 0),
    currency: normalizeCurrency(cfg.currency, DEFAULTS.currency),
  }
  const current = { ...base }
  const configPath = cfg.configFile === false || cfg.configFile === '' || cfg.configFile === null
    ? ''
    : (typeof cfg.configFile === 'string' && cfg.configFile.trim()
      ? cfg.configFile.trim()
      : path.join(os.homedir(), '.dsh', 'composer-autocomplete-config.json'))

  let overrides = {}
  let saveSeq = 0
  let lastSaveError = null

  function snapshot() {
    return { ...current }
  }

  function load() {
    if (!configPath) return
    let raw
    try {
      if (!fs.existsSync(configPath)) return
      raw = fs.readFileSync(configPath, 'utf8')
    } catch (err) {
      warn('user config unreadable; using cordis defaults', { code: err?.code || 'READ_FAILED' })
      return
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      warn('user config is not valid JSON; using cordis defaults', { code: 'INVALID_JSON' })
      return
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
    if (policies.includes(parsed.fallback)) current.fallback = parsed.fallback
    if (typeof parsed.provider === 'string') current.provider = normalizeConfigId(parsed.provider)
    if (typeof parsed.model === 'string') current.model = normalizeConfigId(parsed.model)
    if (parsed.priceInputPerM !== undefined) current.priceInputPerM = normalizePrice(parsed.priceInputPerM, current.priceInputPerM)
    if (parsed.priceOutputPerM !== undefined) current.priceOutputPerM = normalizePrice(parsed.priceOutputPerM, current.priceOutputPerM)
    if (parsed.priceCacheReadPerM !== undefined) current.priceCacheReadPerM = normalizePrice(parsed.priceCacheReadPerM, current.priceCacheReadPerM)
    if (typeof parsed.currency === 'string') current.currency = normalizeCurrency(parsed.currency, current.currency)
    for (const key of Object.keys(base)) if (key in parsed) overrides[key] = current[key]
  }

  function saveNow() {
    if (!configPath) return { ok: true, persistent: false }
    const tmp = configPath + '.tmp-' + process.pid + '-' + (++saveSeq)
    try {
      fs.mkdirSync(path.dirname(configPath), { recursive: true })
      fs.writeFileSync(tmp, JSON.stringify({ version: 1, updatedAt: Date.now(), ...overrides }, null, 2))
      fs.renameSync(tmp, configPath)
      lastSaveError = null
      return { ok: true, persistent: true }
    } catch (err) {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch { /* ignore */ }
      lastSaveError = String(err?.message || err)
      warn('user config save failed', { code: err?.code || 'WRITE_FAILED' })
      return { ok: false, persistent: true, error: lastSaveError }
    }
  }

  function applyPatch(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { status: 400, error: 'config object required' }
    }
    const next = { ...current }
    if (body.reset === true) {
      Object.assign(next, base)
    } else {
      const keys = ['fallback', 'provider', 'model', 'priceInputPerM', 'priceOutputPerM', 'priceCacheReadPerM', 'currency']
      if (!keys.some((k) => body[k] !== undefined)) return { status: 400, error: 'no config fields provided' }
      if (body.fallback !== undefined) {
        if (!policies.includes(body.fallback)) return { status: 400, error: 'invalid fallback' }
        next.fallback = body.fallback
      }
      if (body.provider !== undefined) {
        if (typeof body.provider !== 'string' || body.provider.trim().length > 120) {
          return { status: 400, error: 'provider must be a string (<= 120 chars)' }
        }
        next.provider = normalizeConfigId(body.provider)
      }
      if (body.model !== undefined) {
        if (typeof body.model !== 'string' || body.model.trim().length > 120) {
          return { status: 400, error: 'model must be a string (<= 120 chars)' }
        }
        next.model = normalizeConfigId(body.model)
      }
      for (const field of ['priceInputPerM', 'priceOutputPerM', 'priceCacheReadPerM']) {
        if (body[field] !== undefined) {
          const n = Number(body[field])
          if (!Number.isFinite(n) || n < 0 || n > 1e6) {
            return { status: 400, error: field + ' must be a number between 0 and 1000000' }
          }
          next[field] = n
        }
      }
      if (body.currency !== undefined) {
        if (typeof body.currency !== 'string' || !body.currency.trim() || Array.from(body.currency.trim()).length > 8) {
          return { status: 400, error: 'currency must be a non-empty string (<= 8 chars)' }
        }
        next.currency = body.currency.trim()
      }
    }
    const modelChanged = next.fallback !== current.fallback || next.provider !== current.provider || next.model !== current.model
    const prev = { ...current }
    const priorOverrides = overrides
    overrides = body.reset === true ? {} : { ...overrides }
    if (body.reset !== true) for (const key of Object.keys(base)) if (key in body) overrides[key] = next[key]
    Object.assign(current, next)
    const saved = saveNow()
    if (configPath && (!saved || !saved.ok)) {
      overrides = priorOverrides
      Object.assign(current, prev)
      return {
        status: 500,
        persisted: false,
        error: 'failed to persist config: ' + (saved?.error || 'unknown error'),
        config: snapshot(),
      }
    }
    return {
      status: 200,
      persisted: Boolean(saved?.persistent),
      modelChanged,
      config: snapshot(),
    }
  }

  load()

  return {
    get persistent() { return Boolean(configPath) },
    get lastSaveError() { return lastSaveError },
    get current() { return current },
    snapshot,
    applyPatch,
  }
}
