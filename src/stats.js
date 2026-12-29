/**
 * Numeric prediction-quality statistics with atomic async/sync persistence,
 * corrupt-file quarantine, and 90-day daily-bucket pruning.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { VARIANT_KEY_RE } from './contract.js'

const MAX_STATS_DAYS = 90

export function localDayKey(at = Date.now()) {
  const d = new Date(at)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

function emptyCounters() {
  return {
    displayGenerated: 0, displaySaved: 0, shown: 0, tabs: 0, unseen: 0, dispatched: 0,
    pricedCalls: 0, partialPricedCalls: 0, spend: 0,
    displayLatency: {},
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

function emptyStats() {
  return { version: 1, updatedAt: 0, totals: emptyCounters(), days: {}, variants: {} }
}

function mergeCounters(target, delta) {
  for (const [key, value] of Object.entries(delta)) {
    if (typeof value === 'number') target[key] += value
    else {
      // Outcome counters and the display latency histogram have nested keys.
      for (const [k, n] of Object.entries(value)) target[key][k] = (target[key][k] || 0) + n
    }
  }
}

export function normalizeCounters(raw) {
  const c = emptyCounters()
  if (!raw || typeof raw !== 'object') return c
  const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)
  for (const key of ['displayGenerated', 'displaySaved', 'shown', 'tabs', 'unseen', 'dispatched', 'pricedCalls', 'partialPricedCalls', 'spend', 'predictions', 'modelCalls', 'callsWithUsage', 'inputTokens', 'outputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'latencyMsSum', 'acceptedUnchanged', 'acceptedEdited', 'ignored', 'dropped', 'savedChars']) {
    c[key] = num(raw[key])
  }
  c.spend = Number(c.spend.toFixed(12))
  for (const [ms, count] of Object.entries(raw.displayLatency || {})) {
    if (/^\d{1,6}$/.test(ms)) c.displayLatency[ms] = num(count)
  }
  if (raw.outcomes && typeof raw.outcomes === 'object') {
    for (const outcome of ['PREDICTED', 'ABSTAIN', 'TIMEOUT', 'ERROR']) c.outcomes[outcome] = num(raw.outcomes[outcome])
  }
  return c
}

function addUsage(target, usage) {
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

// Only the categories the provider actually reported require a price.
function priceUsage(usage, input, output, cache) {
  const uncached = usage.inputTokens + usage.cacheWriteTokens
  const readRate = cache || input
  return {
    cost: (uncached * input + usage.cacheReadTokens * readRate + usage.outputTokens * output) / 1e6,
    missing: (uncached > 0 && !input) || (usage.cacheReadTokens > 0 && !readRate) ||
      (usage.outputTokens > 0 && !output),
  }
}

export function createStatsStore(cfg, { promptVersion, getPricing, getDefaultVariant, isDisposed, warn, configUnreadable }) {
  const statsPath = cfg.statsFile === false || cfg.statsFile === '' || cfg.statsFile === null
    ? ''
    : (typeof cfg.statsFile === 'string' && cfg.statsFile.trim()
      ? cfg.statsFile.trim()
      : path.join(os.homedir(), '.dsh', 'composer-autocomplete-stats.json'))

  let epoch = 0
  let loadedCorrupt = false
  let corruptBackup = null
  let readError = null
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

  function quarantineCorrupt() {
    const { dailyCalls, dailyBudget } = getPricing()
    if (configUnreadable?.() || dailyCalls || dailyBudget) {
      // Starting fresh here would silently grant another day's allowance.
      readError = 'STATS_READ_FAILED'
      warn('cannot establish remaining daily allowance', { code: readError })
      return
    }
    loadedCorrupt = true
    const backup = statsPath + '.corrupt-' + Date.now()
    try {
      fs.renameSync(statsPath, backup)
      corruptBackup = backup
      warn('stats file was corrupt; backed it up and started fresh', { code: 'CORRUPT_STATS' })
    } catch {
      readError = 'STATS_READ_FAILED'
      warn('stats file could not be backed up; writes paused until recovery', { code: readError })
    }
  }

  function load() {
    const fresh = emptyStats()
    if (!statsPath) return fresh
    readError = null
    loadedCorrupt = false
    let raw
    try {
      raw = fs.readFileSync(statsPath, 'utf8')
    } catch (err) {
      if (err.code === 'ENOENT') return fresh
      readError = 'STATS_READ_FAILED'
      warn('stats file unreadable; writes paused until recovery', { code: readError })
      return fresh
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      quarantineCorrupt()
      return fresh
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      quarantineCorrupt()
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
        if (!VARIANT_KEY_RE.test(key)) continue
        fresh.variants[key] = normalizeCounters(c)
      }
    }
    return fresh
  }

  let data = load()

  function retryRead() {
    if (!readError) return true
    const restored = load()
    if (readError) return false
    // Uncapped predictions can continue during an outage. Preserve their deltas
    // and keep the epoch so usage arriving after recovery is still accounted for.
    const delta = data
    data = restored
    if (delta.updatedAt) {
      mergeCounters(data.totals, delta.totals)
      for (const scope of ['days', 'variants']) {
        for (const [key, counters] of Object.entries(delta[scope])) {
          mergeCounters(data[scope][key] ??= emptyCounters(), counters)
        }
      }
      pruneOldDays(data.days)
      touch()
    }
    return true
  }

  function saveNow() {
    if (!statsPath) return { ok: true, persistent: false }
    if (readError) return { ok: false, persistent: true, error: readError }
    const writeVersion = ++version
    const tmp = statsPath + '.tmp-' + process.pid + '-' + (++saveSeq)
    try {
      fs.mkdirSync(path.dirname(statsPath), { recursive: true })
      fs.writeFileSync(tmp, JSON.stringify(data))
      fs.renameSync(tmp, statsPath)
      if (writeVersion === version) {
        lastSavedAt = Date.now()
        lastSaveError = null
        warned = false
      }
      return { ok: true, persistent: true, savedAt: lastSavedAt }
    } catch {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch { /* ignore */ }
      lastSaveError = 'STATS_WRITE_FAILED'
      if (!warned) {
        warned = true
        warn('stats save failed; statistics stay in memory', { code: lastSaveError })
      }
      return { ok: false, persistent: true, error: lastSaveError }
    }
  }

  function saveAsync() {
    if (!statsPath || readError || isDisposed()) return
    const expectedVersion = ++version
    const payload = JSON.stringify(data)
    const tmp = statsPath + '.tmp-' + process.pid + '-' + (++saveSeq)
    saveQueue = saveQueue.then(async () => {
      if (isDisposed() || expectedVersion !== version) return
      try {
        await fs.promises.mkdir(path.dirname(statsPath), { recursive: true })
        await fs.promises.writeFile(tmp, payload)
        if (isDisposed() || expectedVersion !== version) {
          try { await fs.promises.unlink(tmp) } catch { /* ignore */ }
          return
        }
        await fs.promises.rename(tmp, statsPath)
        lastSavedAt = Date.now()
        lastSaveError = null
        warned = false
      } catch {
        try { await fs.promises.unlink(tmp) } catch { /* ignore */ }
        lastSaveError = 'STATS_WRITE_FAILED'
        if (!warned) {
          warned = true
          warn('stats save failed; statistics stay in memory', { code: lastSaveError })
        }
      }
    })
  }

  function touch() {
    data.updatedAt = Date.now()
    if (!statsPath || readError || saveTimer) return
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

  function mark(variant, day, name, latency) {
    for (const c of buckets(variant, day)) {
      c[name]++
      if (name === 'shown') {
        const ms = Math.max(100, Math.min(120000, Math.ceil(latency / 100) * 100))
        c.displayLatency[ms] = (c.displayLatency[ms] || 0) + 1
      }
    }
    touch()
  }

  // Reserve synchronously before dispatch so concurrent sessions share the cap.
  function reserve(variant, cand) {
    const day = localDayKey()
    const today = data.days[day]
    const cfg = getPricing()
    if (readError && (cfg.dailyCalls || cfg.dailyBudget)) return { error: readError }
    const [input, output, cache] = cfg.rates[JSON.stringify([cand.provider, cand.model])] ||
      [cfg.priceInputPerM, cfg.priceOutputPerM, cfg.priceCacheReadPerM]
    if (cfg.dailyCalls && today?.dispatched >= cfg.dailyCalls) return { error: 'DAILY_CALL_LIMIT' }
    if (cfg.dailyBudget && (!input || !output)) return { error: 'PRICE_REQUIRED' }
    if (cfg.dailyBudget && today?.spend >= cfg.dailyBudget) return { error: 'DAILY_BUDGET' }
    // A dispatched stream can report usage before cancellation, or finish on
    // another day. Charge its tokens and cost to this day even without an outcome.
    for (const c of buckets(variant, day)) {
      c.dispatched++
      c.modelCalls++
    }
    touch()
    const initial = epoch
    let seen = false
    let missingPrice = false
    let coverage = null
    return { usage(u) {
      if (initial !== epoch || isDisposed()) return
      const clean = emptyCounters()
      if (!addUsage(clean, u)) return
      const { cost, missing } = priceUsage(clean, input, output, cache)
      // A later chunk may introduce an unpriced category. Reclassify this
      // call once, without counting each usage chunk as a separate request.
      const previous = coverage
      missingPrice ||= missing
      if (cost > 0 || previous) coverage = missingPrice ? 'partialPricedCalls' : 'pricedCalls'
      for (const c of buckets(variant, day)) {
        addUsage(c, clean)
        if (!seen) c.callsWithUsage++
        if (coverage !== previous) {
          if (previous) c[previous]--
          c[coverage]++
        }
        c.spend = Number((c.spend + cost).toFixed(12))
      }
      seen = true
      touch()
    } }
  }

  function recordOutcome({ outcome, latencyMs, variant }) {
    for (const c of buckets(variant, localDayKey())) {
      c.predictions += 1
      if (outcome === 'PREDICTED') c.displayGenerated++
      c.outcomes[outcome] = (c.outcomes[outcome] || 0) + 1
      c.latencyMsSum += Math.max(0, Number(latencyMs) || 0)
    }
    touch()
  }

  function recordChoice(kind, savedChars, variant, day) {
    for (const c of buckets(variant || getDefaultVariant(), day || localDayKey())) {
      if (kind === 'unchanged') c.acceptedUnchanged += 1
      else if (kind === 'edited') c.acceptedEdited += 1
      else c.ignored += 1
      if (kind !== 'ignored') {
        c.savedChars += Math.max(0, Number(savedChars) || 0)
        c.displaySaved += Math.max(0, Number(savedChars) || 0)
      }
    }
    touch()
  }

  function recordDropped(variant, day) {
    for (const c of buckets(variant || getDefaultVariant(), day || localDayKey())) c.dropped += 1
    touch()
  }

  function summarizeCounters(c) {
    const { priceInputPerM, priceOutputPerM, priceCacheReadPerM } = getPricing()
    const { cost } = priceUsage(c, priceInputPerM, priceOutputPerM, priceCacheReadPerM)
    const percentile = fraction => {
      let remaining = Math.ceil(c.shown * fraction)
      for (const [ms, count] of Object.entries(c.displayLatency)) {
        remaining -= count
        if (remaining <= 0) return Number(ms)
      }
      return null
    }
    const resolved = c.acceptedUnchanged + c.acceptedEdited + c.ignored
    const rate = (part, whole) => (whole > 0 ? part / whole : null)
    const round = (v, digits) => (v == null ? null : Number(v.toFixed(digits)))
    return {
      displayRate: rate(c.shown, c.displayGenerated),
      callsPer1000Shown: c.shown ? Math.round(1000 * c.dispatched / c.shown) : null,
      displaySaved: c.displaySaved, shown: c.shown, tabs: c.tabs, unseen: c.unseen, dispatched: c.dispatched,
      displayP50: percentile(0.5), displayP95: percentile(0.95),
      spend: c.spend > 0 ? round(c.spend, 6) : null,
      pricedCalls: c.pricedCalls,
      partialPricedCalls: c.partialPricedCalls,
      costPer1000Shown: c.shown && c.spend > 0 ? round(c.spend * 1000 / c.shown, 6) : null,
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
      adoptionRate: rate(c.acceptedUnchanged + c.acceptedEdited, resolved),
      costPerAdoption: c.dispatched && c.pricedCalls === c.dispatched && c.spend > 0 &&
        c.acceptedUnchanged + c.acceptedEdited > 0
        ? round(c.spend / (c.acceptedUnchanged + c.acceptedEdited), 8) : null,
      unchangedRate: rate(c.acceptedUnchanged, resolved),
      editedRate: rate(c.acceptedEdited, resolved),
      ignoredRate: rate(c.ignored, resolved),
      savedChars: c.savedChars,
      avgLatencyMs: c.predictions > 0 ? Math.round(c.latencyMsSum / c.predictions) : null,
      tokens: { input: c.inputTokens, output: c.outputTokens, cacheRead: c.cacheReadTokens, cacheWrite: c.cacheWriteTokens, callsWithUsage: c.callsWithUsage },
      estimatedCost: cost > 0 ? round(cost, 6) : null,
      costPer1000: cost > 0 && c.predictions > 0 ? round(cost / c.predictions * 1000, 6) : null,
    }
  }

  // The summary is both the UI payload and a diagnostic API. Fields the
  // settings page does not render (modelCalls, timeoutRate, errorRate,
  // acceptedUnchanged, acceptedEdited, estimatedCost, updatedAt, top-level
  // persistent) are covered by tests and kept for API compatibility.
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
        readError,
        lastSaveError: readError || lastSaveError,
        loadedFromCorrupt: loadedCorrupt && Boolean(corruptBackup),
        corruptBackupCreated: Boolean(corruptBackup),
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
    if (readError) return { ok: false, persistent: true, error: readError }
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
    get readError() { return readError },
    retryRead,
    mark, reserve, recordOutcome,
    recordChoice,
    recordDropped,
    summary,
    reset,
    flush,
  }
}
