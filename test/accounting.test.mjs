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
