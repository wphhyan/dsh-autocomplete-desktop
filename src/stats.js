/**
 * Numeric prediction-quality statistics with atomic async/sync persistence,
 * corrupt-file quarantine, and 90-day daily-bucket pruning.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const MAX_STATS_DAYS = 90

export function localDayKey(at = Date.now()) {
  const d = new Date(at)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

export function emptyCounters() {
  return {
    predictions: 0,
    outcomes: { PREDICTED: 0, ABSTAIN: 0, TIMEOUT: 0, ERROR: 0 },
    modelCalls: 0,
    callsWithUsage: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    latencyMsSum: 0,
    acceptedUnchanged: 0,
    acceptedEdited: 0,
    ignored: 0,
    dropped: 0,
    savedChars: 0,
  }
}

export function emptyStats() {
  return { version: 1, updatedAt: 0, totals: emptyCounters(), days: {}, variants: {} }
}

export function normalizeCounters(raw) {
  const c = emptyCounters()
  if (!raw || typeof raw !== 'object') return c
  const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)
  for (const key of ['predictions', 'modelCalls', 'callsWithUsage', 'inputTokens', 'outputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'latencyMsSum', 'acceptedUnchanged', 'acceptedEdited', 'ignored', 'dropped', 'savedChars']) {
    c[key] = num(raw[key])
  }
  if (raw.outcomes && typeof raw.outcomes === 'object') {
    for (const outcome of ['PREDICTED', 'ABSTAIN', 'TIMEOUT', 'ERROR']) c.outcomes[outcome] = num(raw.outcomes[outcome])
  }
  return c
}

export function addUsage(target, usage) {
  if (!usage || typeof usage !== 'object') return false
  const n = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)
  const inputTokens = n(usage.inputTokens)
  const outputTokens = n(usage.outputTokens)
  const cacheReadTokens = n(usage.cacheReadTokens)
  const cacheWriteTokens = n(usage.cacheWriteTokens)
  if (!(inputTokens || outputTokens || cacheReadTokens || cacheWriteTokens)) return false
  target.inputTokens += inputTokens
  target.outputTokens += outputTokens
  target.cacheReadTokens += cacheReadTokens
  target.cacheWriteTokens += cacheWriteTokens
  return true
}

export function createStatsStore(cfg, { promptVersion, getPricing, getDefaultVariant, isDisposed, warn }) {
  const statsPath = cfg.statsFile === false || cfg.statsFile === '' || cfg.statsFile === null
    ? ''
    : (typeof cfg.statsFile === 'string' && cfg.statsFile.trim()
      ? cfg.statsFile.trim()
      : path.join(os.homedir(), '.dsh', 'composer-autocomplete-stats.json'))

  let epoch = 0
  let loadedCorrupt = false
  let corruptBackup = null
  let corruptBackupPending = false
  let saveTimer = null
  let warned = false
  let lastSaveError = null
  let lastSavedAt = 0
  let version = 0
  let saveSeq = 0
  let saveQueue = Promise.resolve()

  function pruneOldDays(days, keepDays = MAX_STATS_DAYS) {
    const cutoff = localDayKey(Date.now() - keepDays * 86400000)
    for (const day of Object.keys(days)) {
      if (day < cutoff) delete days[day]
    }
  }

  function quarantineCorrupt(reason) {
    loadedCorrupt = true
    const backup = statsPath + '.corrupt-' + Date.now()
    try {
      fs.renameSync(statsPath, backup)
      corruptBackup = backup
      corruptBackupPending = false
      warn('stats file was corrupt; backed it up and started fresh', { code: 'CORRUPT_STATS' })
    } catch (err) {
      corruptBackupPending = true
      warn('stats file was corrupt and could not be backed up yet; will retry before overwriting', { code: err?.code || 'CORRUPT_BACKUP_FAILED' })
    }
  }

  function load() {
    const fresh = emptyStats()
    if (!statsPath) return fresh
    let raw
    try {
      if (!fs.existsSync(statsPath)) return fresh
      raw = fs.readFileSync(statsPath, 'utf8')
    } catch (err) {
      warn('stats file unreadable; starting with empty statistics', { code: err?.code || 'READ_FAILED' })
      return fresh
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch (err) {
      quarantineCorrupt(String(err?.message || err))
      return fresh
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      quarantineCorrupt('stats root is not an object')
      return fresh
    }
    fresh.updatedAt = Number(parsed.updatedAt) || 0
    fresh.totals = normalizeCounters(parsed.totals)
    if (parsed.days && typeof parsed.days === 'object') {
      for (const [day, c] of Object.entries(parsed.days)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(day)) fresh.days[day] = normalizeCounters(c)
      }
      pruneOldDays(fresh.days)
    }
    if (parsed.variants && typeof parsed.variants === 'object') {
      for (const [key, c] of Object.entries(parsed.variants)) {
        if (!/^turns=\d+;memory=(?:on|off);prompt=[A-Za-z0-9._-]+$/.test(key)) continue
        fresh.variants[key] = normalizeCounters(c)
      }
    }
    return fresh
  }

  const data = load()

  function saveNow() {
    if (!statsPath) return { ok: true, persistent: false }
    const writeVersion = ++version
    const tmp = statsPath + '.tmp-' + process.pid + '-' + (++saveSeq)
    try {
      fs.mkdirSync(path.dirname(statsPath), { recursive: true })
      if (corruptBackupPending) {
        const backup = statsPath + '.corrupt-' + Date.now()
        fs.renameSync(statsPath, backup)
        corruptBackup = backup
        corruptBackupPending = false
      }
      fs.writeFileSync(tmp, JSON.stringify(data))
      fs.renameSync(tmp, statsPath)
      if (writeVersion === version) {
        lastSavedAt = Date.now()
        lastSaveError = null
        warned = false
      }
      return { ok: true, persistent: true, savedAt: lastSavedAt }
    } catch (err) {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch { /* ignore */ }
      lastSaveError = String(err?.message || err)
      if (!warned) {
        warned = true
        warn('stats save failed; statistics stay in memory', { code: err?.code || 'WRITE_FAILED' })
      }
      return { ok: false, persistent: true, error: lastSaveError }
    }
  }

  function saveAsync() {
    if (!statsPath || isDisposed()) return
    const expectedVersion = ++version
    const payload = JSON.stringify(data)
    const tmp = statsPath + '.tmp-' + process.pid + '-' + (++saveSeq)
    saveQueue = saveQueue.then(async () => {
      if (isDisposed() || expectedVersion !== version) return
      try {
        await fs.promises.mkdir(path.dirname(statsPath), { recursive: true })
        if (corruptBackupPending) {
          const backup = statsPath + '.corrupt-' + Date.now()
          await fs.promises.rename(statsPath, backup)
          corruptBackup = backup
          corruptBackupPending = false
        }
        await fs.promises.writeFile(tmp, payload)
        if (isDisposed() || expectedVersion !== version) {
          try { await fs.promises.unlink(tmp) } catch { /* ignore */ }
          return
        }
        await fs.promises.rename(tmp, statsPath)
        lastSavedAt = Date.now()
        lastSaveError = null
        warned = false
      } catch (err) {
        try { await fs.promises.unlink(tmp) } catch { /* ignore */ }
        lastSaveError = String(err?.message || err)
        if (!warned) {
          warned = true
          warn('stats save failed; statistics stay in memory', { code: err?.code || 'WRITE_FAILED' })
        }
      }
    })
  }

  function touch() {
    data.updatedAt = Date.now()
    if (!statsPath || saveTimer) return
    saveTimer = setTimeout(() => {
      saveTimer = null
      saveAsync()
    }, 150)
    if (typeof saveTimer.unref === 'function') saveTimer.unref()
  }

  function flush() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null }
    if (statsPath) return saveNow()
    return { ok: true, persistent: false }
  }

  function buckets(variant, dayOrAt = Date.now()) {
    const day = typeof dayOrAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dayOrAt) ? dayOrAt : localDayKey(dayOrAt)
    if (!data.days[day]) {
      data.days[day] = emptyCounters()
      pruneOldDays(data.days)
    }
    if (!data.variants[variant]) data.variants[variant] = emptyCounters()
    return [data.totals, data.days[day], data.variants[variant]]
  }

  function recordOutcome({ outcome, latencyMs, variant, modelCalls, usage }) {
    for (const c of buckets(variant, localDayKey())) {
      c.predictions += 1
      c.outcomes[outcome] = (c.outcomes[outcome] || 0) + 1
      c.modelCalls += Math.max(0, Number(modelCalls) || 0)
      c.latencyMsSum += Math.max(0, Number(latencyMs) || 0)
      if (usage && addUsage(c, usage)) c.callsWithUsage += 1
    }
    touch()
  }

  function recordChoice(kind, savedChars, variant, day) {
    for (const c of buckets(variant || getDefaultVariant(), day || localDayKey())) {
      if (kind === 'unchanged') c.acceptedUnchanged += 1
      else if (kind === 'edited') c.acceptedEdited += 1
      else c.ignored += 1
      if (kind !== 'ignored') c.savedChars += Math.max(0, Number(savedChars) || 0)
    }
    touch()
  }

  function recordDropped(variant, day) {
    for (const c of buckets(variant || getDefaultVariant(), day || localDayKey())) c.dropped += 1
    touch()
  }

  function summarizeCounters(c) {
    const { priceInputPerM, priceOutputPerM, priceCacheReadPerM } = getPricing()
    const priced = priceInputPerM > 0 || priceOutputPerM > 0 || priceCacheReadPerM > 0
    const cacheRate = priceCacheReadPerM > 0 ? priceCacheReadPerM : priceInputPerM
    const cost = (c.inputTokens * priceInputPerM + c.cacheReadTokens * cacheRate + c.cacheWriteTokens * priceInputPerM + c.outputTokens * priceOutputPerM) / 1e6
    const resolved = c.acceptedUnchanged + c.acceptedEdited + c.ignored
    const rate = (part, whole) => (whole > 0 ? part / whole : null)
    const round = (v, digits) => (v == null ? null : Number(v.toFixed(digits)))
    return {
      predictions: c.predictions,
      outcomes: { ...c.outcomes },
      modelCalls: c.modelCalls,
      abstainRate: rate(c.outcomes.ABSTAIN, c.predictions),
      timeoutRate: rate(c.outcomes.TIMEOUT, c.predictions),
      errorRate: rate(c.outcomes.ERROR, c.predictions),
      acceptedUnchanged: c.acceptedUnchanged,
      acceptedEdited: c.acceptedEdited,
      ignored: c.ignored,
      dropped: c.dropped,
      resolved,
      unchangedRate: rate(c.acceptedUnchanged, resolved),
      editedRate: rate(c.acceptedEdited, resolved),
      ignoredRate: rate(c.ignored, resolved),
      savedChars: c.savedChars,
      avgLatencyMs: c.predictions > 0 ? Math.round(c.latencyMsSum / c.predictions) : null,
      tokens: { input: c.inputTokens, output: c.outputTokens, cacheRead: c.cacheReadTokens, cacheWrite: c.cacheWriteTokens, callsWithUsage: c.callsWithUsage },
      estimatedCost: priced ? round(cost, 6) : null,
      costPer1000: priced && c.predictions > 0 ? round(cost / c.predictions * 1000, 6) : null,
    }
  }

  function summary() {
    const today = localDayKey()
    const { priceInputPerM, priceOutputPerM, priceCacheReadPerM, currency } = getPricing()
    const priced = priceInputPerM > 0 || priceOutputPerM > 0 || priceCacheReadPerM > 0
    return {
      version: 1,
      updatedAt: data.updatedAt,
      currency,
      promptVersion,
      persistent: Boolean(statsPath),
      storage: {
        persistent: Boolean(statsPath),
        lastSavedAt: lastSavedAt || null,
        lastSaveError,
        loadedFromCorrupt: loadedCorrupt,
        corruptBackupCreated: Boolean(corruptBackup || corruptBackupPending),
      },
      pricing: {
        configured: priced,
        inputPerM: priceInputPerM,
        outputPerM: priceOutputPerM,
        cacheReadPerM: priceCacheReadPerM > 0 ? priceCacheReadPerM : priceInputPerM,
      },
      today: { date: today, ...summarizeCounters(data.days[today] || emptyCounters()) },
      totals: summarizeCounters(data.totals),
      variants: Object.entries(data.variants).map(([key, c]) => ({ key, ...summarizeCounters(c) })),
    }
  }

  function reset() {
    epoch += 1
    data.totals = emptyCounters()
    data.days = {}
    data.variants = {}
    data.updatedAt = Date.now()
    return flush()
  }

  return {
    get persistent() { return Boolean(statsPath) },
    get epoch() { return epoch },
    recordOutcome,
    recordChoice,
    recordDropped,
    summary,
    reset,
    flush,
  }
}
