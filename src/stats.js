/**
 * Numeric prediction-quality statistics with atomic async/sync persistence,
 * corrupt-file quarantine, and 90-day daily-bucket pruning.
 */

import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { VARIANT_KEY_RE } from './contract.js'

const MAX_STATS_DAYS = 90

export function localDayKey(at = Date.now()) {
  const d = new Date(at)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

// Only observations collected by 1.7+ enter these denominators.
const qualityFields = [
  'resolved', 'accepted', 'effective', 'rewritten', 'retentionSum', 'retainedChars',
  'unmeasured', 'onTime', 'late', 'predictions', 'local', 'model', 'filtered', 'empty', 'truncated',
  'calls', 'priced', 'spend',
]
const modelKeyPattern = /^[a-f0-9]{16}$/
const maxModels = 128

function emptyCounters() {
  return {
    quality: Object.fromEntries(qualityFields.map(key => [key, 0])),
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
  return { version: 1, updatedAt: 0, totals: emptyCounters(), days: {}, variants: {}, models: {} }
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
  for (const key of qualityFields) c.quality[key] = num(raw.quality?.[key])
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
  // Separate from the disk write sequence: updates can share a millisecond
  // or a pending save, and memory-only stores never queue a write.
  let revision = 0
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
    // Missing counters are allowed for legacy files. Corrupt current-day
    // usage must not silently grant a new allowance or overwrite the file.
    const today = localDayKey()
    const days = parsed.days
    const row = days?.[today]
    const record = value => value && typeof value === 'object' && !Array.isArray(value)
    if (('days' in parsed && !record(days)) || (days && today in days &&
        (!record(row) || ('dispatched' in row && (!Number.isSafeInteger(row.dispatched) || row.dispatched < 0)) ||
         ('spend' in row && (!Number.isFinite(row.spend) || row.spend < 0))))) {
      readError = 'STATS_READ_FAILED'
      warn('invalid daily usage; writes paused until recovery', { code: readError })
      return fresh
    }
    for (const [key, counters] of Object.entries(parsed.models || {})) {
      if (modelKeyPattern.test(key) && Object.keys(fresh.models).length < maxModels) {
        fresh.models[key] = normalizeCounters(counters)
      }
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
    revision++
    if (delta.updatedAt) {
      mergeCounters(data.totals, delta.totals)
      for (const scope of ['days', 'variants', 'models']) {
        for (const [key, counters] of Object.entries(delta[scope])) {
          if (scope === 'models' && !data.models[key] && Object.keys(data.models).length >= maxModels) continue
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
      fs.writeFileSync(tmp, JSON.stringify(data), { mode: 0o600, flag: 'wx' })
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
        await fs.promises.writeFile(tmp, payload, { mode: 0o600, flag: 'wx' })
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
    revision++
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

  // Keep labels in memory only. The persisted key groups actual candidates
  // and requested reasoning tiers without storing provider/model strings.
  const labels = new Map()
  function modelKey(cand, effort) {
    if (!cand?.provider || !cand?.model) return null
    const tier = effort || 'default'
    const key = createHash('sha256').update(JSON.stringify([cand.provider, cand.model, tier])).digest('hex').slice(0, 16)
    if (!data.models[key] && Object.keys(data.models).length >= maxModels) return null
    const valid = id => typeof id === 'string' && /^[\p{L}\p{N}._@:+/-]{1,120}$/u.test(id) && !id.includes('//')
    if ([cand.provider, cand.model, tier].every(valid)) labels.set(key, cand.provider + '/' + cand.model + ' · ' + tier)
    return key
  }

  function buckets(variant, dayOrAt = Date.now(), group = null) {
    const day = typeof dayOrAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dayOrAt) ? dayOrAt : localDayKey(dayOrAt)
    if (!data.days[day]) {
      data.days[day] = emptyCounters()
      pruneOldDays(data.days)
    }
    if (!data.variants[variant]) data.variants[variant] = emptyCounters()
    const rows = [data.totals, data.variants[variant]]
    if (data.days[day]) rows.push(data.days[day])
    if (group && modelKeyPattern.test(group) && (data.models[group] || Object.keys(data.models).length < maxModels)) {
      rows.push(data.models[group] ??= emptyCounters())
    }
    return rows
  }

  function mark(variant, day, name, latency, group) {
    for (const c of buckets(variant, day, group)) {
      if (name === 'onTime' || name === 'late') c.quality[name]++
      else c[name]++
      if (name === 'shown') {
        const ms = Math.max(100, Math.min(120000, Math.ceil(latency / 100) * 100))
        c.displayLatency[ms] = (c.displayLatency[ms] || 0) + 1
      }
    }
    touch()
  }

  // Use the same precision for the limit display and the dispatch guard.
  function dailySpend(row, units) {
    return Number(((row?.spend || 0) * units).toFixed(12))
  }

  // Reserve synchronously before dispatch so concurrent sessions share the cap.
  function reserve(variant, cand, effort) {
    const day = localDayKey()
    const today = data.days[day]
    const cfg = getPricing()
    if (readError && (cfg.dailyCalls || cfg.dailyBudget)) return { error: readError }
    const [input, output, cache] = cfg.rates[JSON.stringify([cand.provider, cand.model])] ||
      [cfg.priceInputPerM, cfg.priceOutputPerM, cfg.priceCacheReadPerM]
    if (cfg.dailyCalls && today?.dispatched >= cfg.dailyCalls) return { error: 'DAILY_CALL_LIMIT' }
    if (cfg.dailyBudget && (!input || !output)) return { error: 'PRICE_REQUIRED' }
    const units = cfg.unitsPerBase || 1
    if (cfg.dailyBudget && dailySpend(today, units) >= cfg.dailyBudget) return { error: 'DAILY_BUDGET' }
    const group = modelKey(cand, effort)
    // A dispatched stream can report usage before cancellation, or finish on
    // another day. Charge its tokens and cost to this day even without an outcome.
    for (const c of buckets(variant, day, group)) {
      c.quality.calls++
      c.dispatched++
      c.modelCalls++
    }
    touch()
    const initial = epoch
    let seen = false
    let missingPrice = false
    let coverage = null
    return { group, usage(u) {
      if (initial !== epoch || isDisposed()) return
      const clean = emptyCounters()
      if (!addUsage(clean, u)) return
      const { cost, missing } = priceUsage(clean, input, output, cache)
      // A later chunk may introduce an unpriced category. Reclassify this
      // call once, without counting each usage chunk as a separate request.
      const previous = coverage
      missingPrice ||= missing
      if (cost > 0 || previous) coverage = missingPrice ? 'partialPricedCalls' : 'pricedCalls'
      for (const c of buckets(variant, day, group)) {
        addUsage(c, clean)
        if (!seen) c.callsWithUsage++
        if (coverage !== previous) {
          if (previous === 'pricedCalls') c.quality.priced--
          if (coverage === 'pricedCalls') c.quality.priced++
          if (previous) c[previous]--
          c[coverage]++
        }
        c.quality.spend = Number((c.quality.spend + cost / units).toFixed(12))
        c.spend = Number((c.spend + cost / units).toFixed(12))
      }
      seen = true
      touch()
    } }
  }

  function recordOutcome({ outcome, latencyMs, variant, group, reason, day = localDayKey() }) {
    for (const c of buckets(variant, day, group)) {
      c.quality.predictions++
      if (outcome === 'ABSTAIN' && ['local', 'model', 'filtered', 'empty', 'truncated'].includes(reason)) c.quality[reason]++
      c.predictions += 1
      if (outcome === 'PREDICTED') c.displayGenerated++
      c.outcomes[outcome] = (c.outcomes[outcome] || 0) + 1
      c.latencyMsSum += Math.max(0, Number(latencyMs) || 0)
    }
    touch()
  }

  function recordChoice(kind, savedChars, variant, day, group, originalChars, measured = true) {
    for (const c of buckets(variant || getDefaultVariant(), day || localDayKey(), group)) {
      const q = c.quality
      if (kind === 'ignored') q.resolved++
      else if (measured && originalChars > 0) {
        q.resolved++
        q.accepted++
        q.retainedChars += savedChars
        q.retentionSum += Math.min(1, savedChars / originalChars)
        if (savedChars > 0) q.effective++
        else q.rewritten++
      } else q.unmeasured++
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

  function recordDropped(variant, day, group) {
    for (const c of buckets(variant || getDefaultVariant(), day || localDayKey(), group)) c.dropped += 1
    touch()
  }

  function summarizeCounters(c) {
    const { priceInputPerM, priceOutputPerM, priceCacheReadPerM } = getPricing()
    const { cost } = priceUsage(c, priceInputPerM, priceOutputPerM, priceCacheReadPerM)
    const spend = c.spend * (getPricing().unitsPerBase || 1)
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
    const q = c.quality
    const timingSamples = q.onTime + q.late
    const spendMeasured = q.spend * (getPricing().unitsPerBase || 1)
    const classified = q.local + q.model + q.filtered + q.empty + q.truncated
    return {
      quality: {
        resolved: q.resolved, effective: q.effective, accepted: q.accepted, rewritten: q.rewritten,
        unmeasured: q.unmeasured, retainedChars: q.retainedChars,
        effectiveRate: rate(q.effective, q.resolved), rewriteRate: rate(q.rewritten, q.accepted),
        meanRetention: rate(q.retentionSum, q.accepted),
        onTime: q.onTime, late: q.late, timingSamples, onTimeRate: rate(q.onTime, timingSamples),
        costPer1000Chars: q.calls && q.calls === q.priced && q.retainedChars && !q.unmeasured
          ? round(spendMeasured * 1000 / q.retainedChars, 8) : null,
        predictions: q.predictions, classified,
        reasons: Object.fromEntries(['local', 'model', 'filtered', 'empty', 'truncated'].map(key => [key, q[key]])),
      },
      displayRate: rate(c.shown, c.displayGenerated),
      callsPer1000Shown: c.shown ? Math.round(1000 * c.dispatched / c.shown) : null,
      displaySaved: c.displaySaved, shown: c.shown, tabs: c.tabs, unseen: c.unseen, dispatched: c.dispatched,
      displayP50: percentile(0.5), displayP95: percentile(0.95),
      spend: spend > 0 ? round(spend, 6) : null,
      pricedCalls: c.pricedCalls,
      partialPricedCalls: c.partialPricedCalls,
      costPer1000Shown: c.shown && spend > 0 ? round(spend * 1000 / c.shown, 6) : null,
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
      costPerAdoption: c.dispatched && c.pricedCalls === c.dispatched && spend > 0 &&
        c.acceptedUnchanged + c.acceptedEdited > 0
        ? round(spend / (c.acceptedUnchanged + c.acceptedEdited), 8) : null,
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
    const { priceInputPerM, priceOutputPerM, priceCacheReadPerM, currency,
      dailyCalls = 0, dailyBudget = 0, unitsPerBase = 1 } = getPricing()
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
      dailyLimits: readError || configUnreadable?.() ? null : {
        calls: dailyCalls, budget: dailyBudget, spend: dailySpend(data.days[today], unitsPerBase) || null,
      },
      today: { date: today, ...summarizeCounters(data.days[today] || emptyCounters()) },
      totals: summarizeCounters(data.totals),
      modelsAtCapacity: Object.keys(data.models).length >= maxModels,
      models: Object.entries(data.models).map(([key, c]) => ({
        key, label: labels.get(key) || '#' + key.slice(0, 8), ...summarizeCounters(c),
      })).sort((a, b) => b.quality.resolved - a.quality.resolved || b.dispatched - a.dispatched),
      variants: Object.entries(data.variants).map(([key, c]) => ({ key, ...summarizeCounters(c) })),
    }
  }

  function reset() {
    if (readError) return { ok: false, persistent: true, error: readError }
    epoch += 1
    revision++
    data.totals = emptyCounters()
    data.days = {}
    data.variants = {}
    data.models = {}
    labels.clear()
    data.updatedAt = Date.now()
    return flush()
  }

  return {
    get persistent() { return Boolean(statsPath) },
    get epoch() { return epoch },
    snapshotKey: () => [revision, localDayKey(), lastSavedAt, readError, lastSaveError, loadedCorrupt],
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
