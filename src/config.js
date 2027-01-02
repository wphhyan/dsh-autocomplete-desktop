/**
 * Defaults and persistent user-editable runtime config (~/.dsh/composer-autocomplete-config.json).
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { CONTEXT_TURNS_DEFAULT, REASONING_EFFORTS } from './contract.js'

export { REASONING_EFFORTS } from './contract.js'

const strategies = ['fast', 'balanced', 'deep']
const MAX_CONFIG_BYTES = 2 * 1024 * 1024

// Derive request-only limits. Switching profiles never rewrites the user's caps.
export function predictionPlan(config, latest, contextTurns, maxInputChars, memoryEnabled) {
  const { strategy, timeoutMs, maxCandidates, reasoningEffort } = config
  const plan = { timeoutMs, maxCandidates, reasoningEffort, contextTurns, maxInputChars, memoryEnabled }
  if (strategy !== 'fast' && strategy !== 'deep') return plan
  const question = String(latest?.user ?? '').trim()
  const followUp = question.length <= 24 || /继续|刚才|上述|前面|上文|第.{1,4}[条项个]|之前|\b(?:previous|above|earlier|continue|that|those)\b/i.test(question)
  if (strategy === 'fast') {
    return {
      ...plan, contextTurns: Math.min(contextTurns, followUp ? 2 : 1),
      maxInputChars: Math.min(maxInputChars, 1600), memoryEnabled: false,
      timeoutMs: Math.min(timeoutMs, 6000), maxCandidates: 1,
    }
  }
  return {
    ...plan, contextTurns: followUp ? contextTurns : Math.min(contextTurns, 2),
    reasoningEffort: reasoningEffort === 'auto' ? 'medium' : reasoningEffort,
  }
}

export const DEFAULTS = {
  strategy: 'balanced',
  personalization: false,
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
}

function normalizeConfigId(value) {
  const s = String(value ?? '').trim()
  return !s || s.toLowerCase() === 'auto' ? 'auto' : s
}

const limits = {
  timeoutMs: [100, 120000, DEFAULTS.timeoutMs],
  maxCandidates: [1, 4, 4],
}

function validLimit(key, value) {
  const [min, max] = limits[key]
  return Number.isFinite(value) && value >= min && value <= max && Number.isInteger(value)
}

export function createConfigStore(cfg, { warn }) {
  const policies = ['strict', 'same', 'any']
  const base = {
    ...Object.fromEntries(Object.entries(limits).map(([key, [, , fallback]]) =>
      [key, validLimit(key, cfg[key]) ? cfg[key] : fallback])),
    timeoutMs: Math.max(100, Math.min(120000, Math.round(Number(cfg.timeoutMs)) || DEFAULTS.timeoutMs)),
    fallback: policies.includes(cfg.fallback) ? cfg.fallback : 'strict',
    provider: normalizeConfigId(cfg.provider),
    model: normalizeConfigId(cfg.model),
    personalization: cfg.personalization === true,
    strategy: strategies.includes(cfg.strategy) ? cfg.strategy : DEFAULTS.strategy,
    reasoningEffort: REASONING_EFFORTS.includes(cfg.reasoningEffort) ? cfg.reasoningEffort : 'auto',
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
      // Missing fields and legacy billing keys are ignored on upgrade. A broken
      // active route or runtime limit must still fail closed until recovered.
      for (const key of ['provider', 'model']) {
        if (key in parsed && (typeof parsed[key] !== 'string' || !parsed[key].trim())) return null
      }
      if ('fallback' in parsed && !policies.includes(parsed.fallback)) return null
      if ('strategy' in parsed && !strategies.includes(parsed.strategy)) return null
      if ('reasoningEffort' in parsed && !REASONING_EFFORTS.includes(parsed.reasoningEffort)) return null
      if ('personalization' in parsed && typeof parsed.personalization !== 'boolean') return null
      if ('redactSecrets' in parsed && typeof parsed.redactSecrets !== 'boolean') return null
      for (const key of Object.keys(limits)) {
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
      const info = fs.statSync(configPath)
      if (!info.isFile() || info.size > MAX_CONFIG_BYTES) {
        readError = 'CONFIG_READ_FAILED'
        warn('user config too large or invalid; changes paused until recovery', { code: readError })
        return
      }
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
    if (policies.includes(parsed.fallback)) current.fallback = parsed.fallback
    if (strategies.includes(parsed.strategy)) current.strategy = parsed.strategy
    if (REASONING_EFFORTS.includes(parsed.reasoningEffort)) current.reasoningEffort = parsed.reasoningEffort
    if (typeof parsed.provider === 'string') current.provider = normalizeConfigId(parsed.provider)
    if (typeof parsed.model === 'string') current.model = normalizeConfigId(parsed.model)
    if (typeof parsed.personalization === 'boolean') current.personalization = parsed.personalization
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
    let info
    try { info = fs.statSync(configPath) } catch { return failed }
    if (!info.isFile()) return failed
    if (info.size > MAX_CONFIG_BYTES) {
      const tmp = configPath + '.tmp-' + process.pid + '-' + (++saveSeq)
      const backup = configPath + '.corrupt-' + Date.now() + '-' + process.pid + '-' + (++saveSeq)
      let backedUp = false
      try {
        fs.mkdirSync(path.dirname(configPath), { recursive: true })
        fs.writeFileSync(tmp, JSON.stringify({ version: 1, updatedAt: Date.now(), ...overrides }, null, 2), { mode: 0o600, flag: 'wx' })
        fs.renameSync(configPath, backup)
        backedUp = true
        fs.renameSync(tmp, configPath)
        readError = null
        lastSaveError = null
        return { ok: true, persistent: true }
      } catch {
        if (backedUp) {
          try { fs.renameSync(backup, configPath) } catch { /* ignore */ }
        }
        try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch { /* ignore */ }
        lastSaveError = 'CONFIG_WRITE_FAILED'
        warn('user config backup reset failed', { code: lastSaveError })
        return { ok: false, persistent: true, error: lastSaveError }
      }
    }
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
      fs.writeFileSync(tmp, JSON.stringify({ version: 1, updatedAt: Date.now(), ...overrides }, null, 2), { mode: 0o600, flag: 'wx' })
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
      const keys = [...Object.keys(limits), 'strategy', 'fallback', 'provider', 'model', 'reasoningEffort', 'redactSecrets', 'personalization']
      if (!keys.some((k) => body[k] !== undefined)) return { status: 400, error: 'no config fields provided' }
      for (const key of Object.keys(limits)) {
        if (!fields.has(key)) continue
        if (!validLimit(key, body[key])) return { status: 400, error: 'invalid ' + key }
        next[key] = body[key]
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
      if (body.strategy !== undefined) {
        if (!strategies.includes(body.strategy)) return { status: 400, error: 'invalid strategy' }
        next.strategy = body.strategy
      }
      if (body.reasoningEffort !== undefined) {
        if (!REASONING_EFFORTS.includes(body.reasoningEffort)) return { status: 400, error: 'invalid reasoningEffort' }
        next.reasoningEffort = body.reasoningEffort
      }
      if (body.personalization !== undefined) {
        if (typeof body.personalization !== 'boolean') return { status: 400, error: 'personalization must be a boolean' }
        next.personalization = body.personalization
      }
      if (body.redactSecrets !== undefined) {
        if (typeof body.redactSecrets !== 'boolean') return { status: 400, error: 'redactSecrets must be a boolean' }
        next.redactSecrets = body.redactSecrets
      }
    }
    const modelChanged = next.strategy !== current.strategy || next.fallback !== current.fallback || next.provider !== current.provider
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
    // Keep custom profiles and in-memory tests isolated from the default home.
    sidecar(name) {
      if (!configPath) return false
      return path.resolve(typeof cfg.configFile === 'string'
        ? configPath + '.' + name + '.json'
        : path.join(path.dirname(configPath), 'composer-autocomplete-' + name + '.json'))
    },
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
