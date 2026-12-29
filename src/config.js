/**
 * Defaults and persistent user-editable runtime config (~/.dsh/composer-autocomplete-config.json).
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { CONTEXT_TURNS_DEFAULT, REASONING_EFFORTS } from './contract.js'

export { REASONING_EFFORTS } from './contract.js'

export const DEFAULTS = {
  provider: 'auto',
  model: 'auto',
  reasoningEffort: 'auto',
  maxOutputTokens: 512,
  maxSuggestionChars: 120,
  maxInputChars: 3600,
  contextTurns: CONTEXT_TURNS_DEFAULT,
  memory: true,
  memoryChars: 600,
  memoryRounds: 6,
  timeoutMs: 25000,
  priceInputPerM: 0,
  priceOutputPerM: 0,
  priceCacheReadPerM: 0,
  currency: '¥',
}

function normalizeConfigId(value) {
  const s = String(value ?? '').trim()
  return !s || s.toLowerCase() === 'auto' ? 'auto' : s
}

function normalizePrice(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 && n <= 1e6 ? n : fallback
}

function normalizeCurrency(value, fallback = DEFAULTS.currency) {
  const s = typeof value === 'string' ? value.trim() : ''
  return s && Array.from(s).length <= 8 ? s : fallback
}

const limits = {
  timeoutMs: [100, 120000, DEFAULTS.timeoutMs],
  maxCandidates: [1, 4, 4],
  dailyCalls: [0, 1000000, 0],
  dailyBudget: [0, 1000000, 0],
}
function validLimit(key, value) {
  const [min, max] = limits[key]
  return Number.isFinite(value) && value >= min && value <= max &&
    (key === 'dailyBudget' || Number.isInteger(value))
}

export function createConfigStore(cfg, { warn }) {
  const policies = ['strict', 'same', 'any']
  const base = {
    ...Object.fromEntries(Object.entries(limits).map(([key, [, , fallback]]) =>
      [key, validLimit(key, cfg[key]) ? cfg[key] : fallback])),
    rates: {},
    timeoutMs: Math.max(100, Math.min(120000, Math.round(Number(cfg.timeoutMs)) || DEFAULTS.timeoutMs)),
    fallback: policies.includes(cfg.fallback) ? cfg.fallback : 'strict',
    provider: normalizeConfigId(cfg.provider),
    model: normalizeConfigId(cfg.model),
    reasoningEffort: REASONING_EFFORTS.includes(cfg.reasoningEffort) ? cfg.reasoningEffort : 'auto',
    priceInputPerM: normalizePrice(cfg.priceInputPerM, 0),
    priceOutputPerM: normalizePrice(cfg.priceOutputPerM, 0),
    priceCacheReadPerM: normalizePrice(cfg.priceCacheReadPerM, 0),
    currency: normalizeCurrency(cfg.currency, DEFAULTS.currency),
    redactSecrets: cfg.redactSecrets !== false,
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
  let readError = null

  function snapshot() {
    return { ...current }
  }

  function parseConfig(raw) {
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
      // Missing fields are normal on upgrade. A broken route or limit must
      // not silently opt the user into automatic routing or unlimited calls.
      for (const key of ['provider', 'model']) {
        if (key in parsed && (typeof parsed[key] !== 'string' || !parsed[key].trim())) return null
      }
      if ('fallback' in parsed && !policies.includes(parsed.fallback)) return null
      if ('reasoningEffort' in parsed && !REASONING_EFFORTS.includes(parsed.reasoningEffort)) return null
      if ('redactSecrets' in parsed && typeof parsed.redactSecrets !== 'boolean') return null
      for (const key of ['dailyCalls', 'dailyBudget']) {
        if (key in parsed && !validLimit(key, parsed[key])) return null
      }
      return parsed
    } catch { /* preserve malformed files until explicit recovery */ }
    return null
  }

  function load() {
    if (!configPath) return
    readError = null
    lastSaveError = null
    let parsed
    try {
      parsed = parseConfig(fs.readFileSync(configPath, 'utf8'))
    } catch (err) {
      if (err.code === 'ENOENT') return
    }
    if (!parsed) {
      readError = 'CONFIG_READ_FAILED'
      warn('user config unreadable; changes paused until recovery', { code: readError })
      return
    }
    for (const key of Object.keys(limits)) if (validLimit(key, parsed[key])) current[key] = parsed[key]
    if (parsed.rates && typeof parsed.rates === 'object') {
      for (const [id, rates] of Object.entries(parsed.rates)) {
        if (id.startsWith('[') && Array.isArray(rates) && rates.length === 3 &&
            rates.every(n => typeof n === 'number' && normalizePrice(n, null) !== null)) current.rates = { ...current.rates, [id]: rates }
      }
    }
    if (policies.includes(parsed.fallback)) current.fallback = parsed.fallback
    if (REASONING_EFFORTS.includes(parsed.reasoningEffort)) current.reasoningEffort = parsed.reasoningEffort
    if (typeof parsed.provider === 'string') current.provider = normalizeConfigId(parsed.provider)
    if (typeof parsed.model === 'string') current.model = normalizeConfigId(parsed.model)
    if (parsed.priceInputPerM !== undefined) current.priceInputPerM = normalizePrice(parsed.priceInputPerM, current.priceInputPerM)
    if (parsed.priceOutputPerM !== undefined) current.priceOutputPerM = normalizePrice(parsed.priceOutputPerM, current.priceOutputPerM)
    if (parsed.priceCacheReadPerM !== undefined) current.priceCacheReadPerM = normalizePrice(parsed.priceCacheReadPerM, current.priceCacheReadPerM)
    if (typeof parsed.currency === 'string') current.currency = normalizeCurrency(parsed.currency, current.currency)
    if (typeof parsed.redactSecrets === 'boolean') current.redactSecrets = parsed.redactSecrets
    for (const key of Object.keys(base)) if (key in parsed) overrides[key] = current[key]
  }

  function retryRead() {
    if (readError) load()
    return !readError
  }

  function backupAndReset() {
    const failed = { ok: false, error: 'CONFIG_READ_FAILED' }
    if (!readError) return failed
    let raw
    try { raw = fs.readFileSync(configPath) } catch { return failed }
    // A transient failure may already have cleared. Let retryRead recover that file.
    if (parseConfig(raw)) return failed
    const saved = saveNow(raw)
    if (saved.ok) readError = null
    return saved
  }

  function saveNow(corrupt) {
    if (!configPath) return { ok: true, persistent: false }
    const tmp = configPath + '.tmp-' + process.pid + '-' + (++saveSeq)
    try {
      fs.mkdirSync(path.dirname(configPath), { recursive: true })
      fs.writeFileSync(tmp, JSON.stringify({ version: 1, updatedAt: Date.now(), ...overrides }, null, 2))
      if (corrupt) {
        fs.writeFileSync(configPath + '.corrupt-' + Date.now(), corrupt, { flag: 'wx', mode: 0o600 })
        if (!fs.readFileSync(configPath).equals(corrupt)) throw new Error('config changed during recovery')
      }
      fs.renameSync(tmp, configPath)
      lastSaveError = null
      return { ok: true, persistent: true }
    } catch {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch { /* ignore */ }
      lastSaveError = 'CONFIG_WRITE_FAILED'
      warn('user config save failed', { code: lastSaveError })
      return { ok: false, persistent: true, error: lastSaveError }
    }
  }

  function applyPatch(body) {
    if (readError) return { status: 503, persisted: false, error: readError, config: snapshot() }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { status: 400, error: 'config object required' }
    }
    const next = { ...current }
    const fields = new Set(Object.keys(body))
    if (body.reset === true) {
      Object.assign(next, base)
    } else {
      const keys = [...Object.keys(limits), 'modelRate', 'fallback', 'provider', 'model', 'reasoningEffort', 'priceInputPerM', 'priceOutputPerM', 'priceCacheReadPerM', 'currency', 'redactSecrets']
      if (!keys.some((k) => body[k] !== undefined)) return { status: 400, error: 'no config fields provided' }
      fields.delete('rates')
      for (const key of Object.keys(limits)) {
        if (!fields.has(key)) continue
        if (!validLimit(key, body[key])) return { status: 400, error: 'invalid ' + key }
        next[key] = body[key]
      }
      if (fields.has('modelRate')) {
        const { provider, model, prices } = body.modelRate || {}
        if (![provider, model].every(id => typeof id === 'string' && id && id.length <= 120 && id !== 'auto') ||
            !Array.isArray(prices) || prices.length !== 3 ||
            !prices.every(n => typeof n === 'number' && normalizePrice(n, null) !== null)) {
          return { status: 400, error: 'invalid model rate' }
        }
        const id = JSON.stringify([provider, model])
        next.rates = { ...current.rates }
        if (prices.some(Boolean)) next.rates[id] = prices
        else delete next.rates[id]
        fields.add('rates')
      }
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
      if (body.reasoningEffort !== undefined) {
        if (!REASONING_EFFORTS.includes(body.reasoningEffort)) return { status: 400, error: 'invalid reasoningEffort' }
        next.reasoningEffort = body.reasoningEffort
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
      if (body.redactSecrets !== undefined) {
        if (typeof body.redactSecrets !== 'boolean') return { status: 400, error: 'redactSecrets must be a boolean' }
        next.redactSecrets = body.redactSecrets
      }
    }
    const modelChanged = next.fallback !== current.fallback || next.provider !== current.provider
      || next.model !== current.model || next.reasoningEffort !== current.reasoningEffort
    const prev = { ...current }
    const priorOverrides = overrides
    overrides = body.reset === true ? {} : { ...overrides }
    if (body.reset !== true) for (const key of Object.keys(base)) if (fields.has(key)) overrides[key] = next[key]
    Object.assign(current, next)
    const saved = saveNow()
    if (configPath && (!saved || !saved.ok)) {
      overrides = priorOverrides
      Object.assign(current, prev)
      return {
        status: 500,
        persisted: false,
        error: 'CONFIG_WRITE_FAILED',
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
    get readError() { return readError },
    get current() { return current },
    retryRead,
    backupAndReset,
    snapshot,
    applyPatch,
  }
}
