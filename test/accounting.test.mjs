import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { createStatsStore, normalizeCounters } from '../src/stats.js'

const variant = 'turns=3;memory=on;prompt=V2.7'
const model = { provider: 'fixture', model: 'fast' }

function accounting(prices, statsFile = false) {
  const cfg = { priceInputPerM: 0, priceOutputPerM: 0, priceCacheReadPerM: 0, rates: {}, ...prices }
  const store = createStatsStore({ statsFile }, {
    getPricing: () => cfg, isDisposed: () => false, warn() {},
  })
  return { cfg, store, reserve: () => store.reserve(variant, model) }
}

test('dispatch day and model prices survive a midnight change, including cache fallback', () => {
  const rates = { '["fixture","fast"]': [2, 5, 0] }
  const { cfg, store, reserve } = accounting({ rates, dailyCalls: 1, dailyBudget: 0.002 })
  const original = Date.now
  const midnight = new Date(2026, 11, 27).getTime()
  try {
    Date.now = () => midnight - 1
    const ticket = reserve()
    Date.now = () => midnight
    cfg.rates = { '["fixture","fast"]': [10, 20, 30] }
    ticket.usage({ inputTokens: 1000, cacheReadTokens: 100, cacheWriteTokens: 10 })
    ticket.usage({ outputTokens: 100 })
    store.recordOutcome({ outcome: 'ABSTAIN', variant, latencyMs: 1 })
    const { today, totals, variants } = store.summary()
    assert.equal(today.predictions, 1)
    assert.equal(today.dispatched, 0)
    assert.equal(today.modelCalls, 0)
    assert.equal(today.tokens.callsWithUsage, 0)
    assert.equal(today.spend, null)
    assert.equal(totals.spend, 0.00272)
    assert.equal(variants[0].pricedCalls, 1)
    assert.equal(variants[0].tokens.callsWithUsage, 1)
    assert.equal(reserve().error, undefined)
    Date.now = () => midnight - 1
    assert.equal(store.summary().today.spend, 0.00272)
    assert.equal(store.summary().today.tokens.input, 1000)
    assert.equal(store.summary().today.predictions, 0)
    assert.equal(reserve().error, 'DAILY_CALL_LIMIT')
  } finally { Date.now = original }
})

test('coverage follows the token categories reported across chunks of each call', () => {
  const { store, reserve } = accounting({ priceCacheReadPerM: 1 })
  const ticket = reserve()
  ticket.usage({ inputTokens: 1200, outputTokens: 10 })
  const noMatch = store.summary().today
  assert.equal(noMatch.spend, null)
  assert.equal(noMatch.estimatedCost, null)
  assert.equal(noMatch.pricedCalls, 0)
  assert.equal(noMatch.partialPricedCalls, 0)
  ticket.usage({ cacheReadTokens: 250 })
  const second = reserve()
  second.usage({ cacheReadTokens: 250 })
  assert.equal(store.summary().today.pricedCalls, 1)
  second.usage({ cacheWriteTokens: 500 })
  second.usage({ outputTokens: 30 })
  const { today } = store.summary()
  assert.equal(today.pricedCalls, 0)
  assert.equal(today.partialPricedCalls, 2)
  assert.equal(today.spend, 0.0005)
  assert.deepEqual(today.tokens, { input: 1200, output: 40, cacheRead: 500, cacheWrite: 500, callsWithUsage: 2 })
  assert.equal(normalizeCounters(today).partialPricedCalls, 2)
  assert.equal(normalizeCounters({ pricedCalls: 1 }).partialPricedCalls, 0)
  store.reset()
  second.usage({ cacheReadTokens: 1 })
  assert.equal(store.summary().totals.spend, null)
  assert.equal(store.summary().totals.tokens.callsWithUsage, 0)
})

test('unreadable statistics expose a fixed error without a path', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-read-'))
  t.after(() => fs.rmdirSync(dir))
  const { store } = accounting({}, dir)
  const summary = store.summary()
  assert.equal(summary.storage.lastSaveError, 'STATS_READ_FAILED')
  assert.ok(!JSON.stringify(summary).includes(dir))
})

test('ten tenths reach the budget, including legacy float totals', () => {
  const { reserve,store } = accounting({dailyBudget:1,priceInputPerM:100,priceOutputPerM:150})
  for (let i=0;i<10;i++) reserve().usage({inputTokens:1000})
  assert.equal(store.summary().today.spend,1)
  assert.equal(reserve().error,'DAILY_BUDGET')
  assert.equal(normalizeCounters({spend:0.9999999999999999}).spend,1)
  assert.equal(normalizeCounters({spend:0.99999999}).spend,0.99999999)
})

test('adoption includes edited sends, partial coverage suppresses unit costs', () => {
  const {store,reserve} = accounting({priceInputPerM:100,priceOutputPerM:150})
  reserve().usage({inputTokens:1000})
  for (const kind of ['unchanged','edited','ignored']) store.recordChoice(kind,3,variant)
  const summary = store.summary()
  for (const row of [summary.today,summary.totals,summary.variants[0]]) {
    assert.equal(row.adoptionRate,2/3)
    assert.equal(row.costPerAdoption,0.05)
  }
  reserve()
  assert.equal(store.summary().today.costPerAdoption,null)
})

test('currency conversion preserves budget, other routes and delayed usage across restart', async t => {
  const { createConfigStore } = await import('../src/config.js')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-money-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const configFile = path.join(dir, 'config.json')
  const statsFile = path.join(dir, 'stats.json')
  const open = () => {
    const config = createConfigStore({ configFile }, { warn() {} })
    const stats = createStatsStore({ statsFile }, { getPricing: () => config.current, isDisposed: () => false, warn() {} })
    return { config, stats }
  }
  const { config, stats } = open()
  assert.equal(config.applyPatch({ dailyBudget: 14.4, priceInputPerM: 14.4, priceOutputPerM: 21.6,
    modelRate: { ...model, prices: [7.2, 14.4, 0] } }).status, 200)
  stats.reserve(variant, model).usage({ inputTokens: 1e6 })
  const delayed = stats.reserve(variant, model)
  assert.equal(config.applyPatch({ currency: '$' }).status, 400)
  assert.equal(config.applyPatch({ currency: '$', usdCny: 7.2 }).status, 200)
  assert.equal(stats.summary().today.spend, 1)
  delayed.usage({ inputTokens: 1e6 })
  stats.flush()
  const restored = open()
  assert.equal(restored.config.current.dailyBudget, 2)
  assert.deepEqual(Object.values(restored.config.current.rates), [[1, 2, 0]])
  assert.equal(restored.config.current.priceInputPerM, 2)
  assert.equal(restored.stats.summary().today.spend, 2)
  assert.equal(restored.stats.reserve(variant, model).error, 'DAILY_BUDGET')
  if (process.platform !== 'win32') {
    for (const file of [configFile, statsFile]) assert.equal(fs.statSync(file).mode & 0o777, 0o600)
  }
})

test('quality starts at upgrade and persists only hashed model groups', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quality-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'stats.json')
  fs.writeFileSync(file, JSON.stringify({ version: 1, totals: { edited: 9 } }))
  const { store } = accounting({ priceInputPerM: 3 }, file)
  assert.equal(store.summary().totals.quality.rewriteRate, null)
  const ticket = store.reserve(variant, model, 'low')
  ticket.usage({ inputTokens: 1000 })
  store.recordChoice('edited', 3, variant, undefined, ticket.group, 6)
  const q = store.summary().totals.quality
  assert.equal(q.meanRetention, 0.5)
  assert.equal(q.costPer1000Chars, 1)
  store.reserve(variant, model, 'high')
  assert.equal(store.summary().totals.quality.costPer1000Chars, null)
  store.flush()
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /fixture|fast|low|high/)
  const restored = accounting({}, file).store.summary()
  assert.equal(restored.models.length, 2)
  assert.deepEqual(restored.models[0].quality, q)
})

test('strategy limits are reversible, persistent and respect explicit effort and tighter limits', async t => {
  const { createConfigStore, predictionPlan } = await import('../src/config.js')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'strategy-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const open = () => createConfigStore({ configFile: path.join(dir, 'config.json') }, { warn() {} })
  const store = open()
  assert.equal(store.applyPatch({ strategy: 'unknown' }).status, 400)
  assert.equal(store.applyPatch({ strategy: 'fast', timeoutMs: 1500 }).status, 200)
  const next = open()
  assert.equal(next.current.strategy, 'fast')
  const plan = () => predictionPlan(next.current, { user: 'continue' }, 3, 900, true)
  assert.deepEqual(plan(), { timeoutMs: 1500, maxCandidates: 1, reasoningEffort: 'auto', contextTurns: 2, maxInputChars: 900, memoryEnabled: false })
  next.applyPatch({ strategy: 'deep' })
  assert.equal(plan().reasoningEffort, 'medium')
  assert.equal(plan().contextTurns, 3)
  assert.equal(plan().memoryEnabled, true)
  next.applyPatch({ reasoningEffort: 'low' })
  assert.equal(plan().reasoningEffort, 'low')
  next.applyPatch({ strategy: 'balanced' })
  assert.equal(plan().maxCandidates, 4)
  assert.equal(plan().timeoutMs, 1500)
})

test('new groups beyond capacity still count toward totals, cost and limits', () => {
  const { store } = accounting({ dailyCalls: 129, priceInputPerM: 1 })
  assert.equal(store.summary().modelsAtCapacity, false)
  for (let i = 0; i < 129; i++) {
    const ticket = store.reserve(variant, { ...model, model: 'model-' + i })
    ticket.usage({ inputTokens: 1000 })
  }
  const s = store.summary()
  assert.equal(s.modelsAtCapacity, true)
  assert.equal(s.models.length, 128)
  assert.equal(s.today.dispatched, 129)
  assert.equal(s.totals.spend, 0.129)
  assert.equal(store.reserve(variant, model).error, 'DAILY_CALL_LIMIT')
  store.reset()
  assert.equal(store.summary().modelsAtCapacity, false)
})

test('daily panel follows saved limits, reported amounts, reset and host-local date', t => {
  const realNow = Date.now
  let now = new Date(2026, 11, 28, 12).getTime()
  Date.now = () => now
  t.after(() => { Date.now = realNow })
  const { store, reserve, cfg } = accounting({ priceInputPerM: 0.1, priceOutputPerM: 1 })
  const limits = () => store.summary().dailyLimits
  assert.deepEqual(limits(), { calls: 0, budget: 0, spend: null })
  reserve().usage({ inputTokens: 1 })
  cfg.dailyCalls = 3
  cfg.dailyBudget = 0.0000007
  cfg.unitsPerBase = 7
  assert.deepEqual(limits(), { calls: 3, budget: 0.0000007, spend: 0.0000007 })
  assert.equal(reserve().error, 'DAILY_BUDGET')
  now += 86400000
  assert.equal(limits().spend, null)
  assert.equal(store.summary().today.dispatched, 0)
  reserve().usage({ inputTokens: 2 })
  store.reset()
  assert.deepEqual(limits(), { calls: 3, budget: 0.0000007, spend: null })
})

test('currency round-trip back to baseCurrency resets unitsPerBase to 1 without FX drift', async t => {
  const { createConfigStore } = await import('../src/config.js')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-fx-rt-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const configFile = path.join(dir, 'config.json')
  const statsFile = path.join(dir, 'stats.json')
  const open = () => {
    const config = createConfigStore({ configFile }, { warn() {} })
    const stats = createStatsStore({ statsFile }, { getPricing: () => config.current, isDisposed: () => false, warn() {} })
    return { config, stats }
  }
  const { config, stats } = open()
  assert.equal(config.current.baseCurrency, '¥')
  assert.equal(config.applyPatch({ priceInputPerM: 10, priceOutputPerM: 20 }).status, 200)
  stats.reserve(variant, model).usage({ inputTokens: 1e6 })
  assert.equal(stats.summary().today.spend, 10)
  // Switch ¥ -> $ at 7.2, then back $ -> ¥ at a different rate 7.3
  assert.equal(config.applyPatch({ currency: '$', usdCny: 7.2 }).status, 200)
  assert.equal(config.current.baseCurrency, '¥')
  assert.equal(config.applyPatch({ currency: '¥', usdCny: 7.3 }).status, 200)
  assert.equal(config.current.unitsPerBase, 1)
  assert.equal(stats.summary().today.spend, 10)
  stats.flush()
  const restored = open()
  assert.equal(restored.config.current.baseCurrency, '¥')
  assert.equal(restored.config.current.unitsPerBase, 1)
  assert.equal(restored.stats.summary().today.spend, 10)
})
