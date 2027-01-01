import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { createStatsStore, normalizeCounters } from '../src/stats.js'

const variant = 'turns=3;memory=on;prompt=V2.7'
const model = { provider: 'fixture', model: 'fast' }

function accounting(statsFile = false) {
  const store = createStatsStore({ statsFile }, { isDisposed: () => false, warn() {} })
  return { store, reserve: () => store.reserve(variant, model) }
}

test('dispatch day survives a midnight change for delayed usage chunks', () => {
  const { store, reserve } = accounting()
  const original = Date.now
  const midnight = new Date(2026, 11, 27).getTime()
  try {
    Date.now = () => midnight - 1
    const ticket = reserve()
    Date.now = () => midnight
    ticket.usage({ inputTokens: 1000, cacheReadTokens: 100, cacheWriteTokens: 10 })
    ticket.usage({ outputTokens: 100 })
    store.recordOutcome({ outcome: 'ABSTAIN', variant, latencyMs: 1 })
    const { today, totals, variants } = store.summary()
    assert.equal(today.predictions, 1)
    assert.equal(today.dispatched, 0)
    assert.equal(today.modelCalls, 0)
    assert.equal(today.tokens.callsWithUsage, 0)
    assert.equal(totals.tokens.input, 1000)
    assert.equal(totals.tokens.output, 100)
    assert.equal(totals.tokens.cacheRead, 100)
    assert.equal(totals.tokens.cacheWrite, 10)
    assert.equal(variants[0].tokens.callsWithUsage, 1)
    Date.now = () => midnight - 1
    assert.equal(store.summary().today.tokens.input, 1000)
    assert.equal(store.summary().today.predictions, 0)
  } finally { Date.now = original }
})

test('usage aggregates across chunks and reset ignores late chunks from prior epoch', () => {
  const { store, reserve } = accounting()
  const ticket = reserve()
  ticket.usage({ inputTokens: 1200, outputTokens: 10 })
  ticket.usage({ cacheReadTokens: 250 })
  const second = reserve()
  second.usage({ cacheReadTokens: 250 })
  second.usage({ cacheWriteTokens: 500 })
  second.usage({ outputTokens: 30 })
  const { today } = store.summary()
  assert.deepEqual(today.tokens, { input: 1200, output: 40, cacheRead: 500, cacheWrite: 500, callsWithUsage: 2 })
  assert.equal(normalizeCounters({ dispatched: 3, spend: 9.9 }).dispatched, 3)
  store.reset()
  second.usage({ cacheReadTokens: 1 })
  assert.equal(store.summary().totals.tokens.callsWithUsage, 0)
})

test('unreadable statistics expose a fixed error without a path', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-read-'))
  t.after(() => fs.rmdirSync(dir))
  const { store } = accounting(dir)
  const summary = store.summary()
  assert.equal(summary.storage.lastSaveError, 'STATS_READ_FAILED')
  assert.ok(!JSON.stringify(summary).includes(dir))
})

test('adoption includes edited sends across today, totals and variant summaries', () => {
  const { store, reserve } = accounting()
  reserve().usage({ inputTokens: 1000 })
  for (const kind of ['unchanged', 'edited', 'ignored']) store.recordChoice(kind, 3, variant)
  const summary = store.summary()
  for (const row of [summary.today, summary.totals, summary.variants[0]]) {
    assert.equal(row.adoptionRate, 2 / 3)
    assert.equal(row.unchangedRate, 1 / 3)
    assert.equal(row.editedRate, 1 / 3)
    assert.equal(row.ignoredRate, 1 / 3)
  }
})

test('quality starts at upgrade and persists only hashed model groups', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quality-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'stats.json')
  fs.writeFileSync(file, JSON.stringify({ version: 1, totals: { edited: 9 } }))
  const { store } = accounting(file)
  assert.equal(store.summary().totals.quality.rewriteRate, null)
  const ticket = store.reserve(variant, model, 'low')
  ticket.usage({ inputTokens: 1000 })
  store.recordChoice('edited', 3, variant, undefined, ticket.group, 6)
  const q = store.summary().totals.quality
  assert.equal(q.meanRetention, 0.5)
  store.reserve(variant, model, 'high')
  store.flush()
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /fixture|fast|low|high/)
  const restored = accounting(file).store.summary()
  assert.equal(restored.models.length, 2)
  assert.deepEqual(restored.models[0].quality, q)
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(file).mode & 0o777, 0o600)
  }
})

test('strategy limits are reversible, persistent and respect explicit effort and tighter limits', async t => {
  const { createConfigStore, predictionPlan } = await import('../src/config.js')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'strategy-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const open = () => createConfigStore({ configFile: path.join(dir, 'config.json') }, { warn() {} })
  const store = open()
  assert.equal(store.applyPatch({ strategy: 'unknown' }).status, 400)
  assert.equal(store.applyPatch({ strategy: 'fast', timeoutMs: 1500, maxCandidates: 2 }).status, 200)
  const next = open()
  assert.equal(next.current.strategy, 'fast')
  assert.equal(next.current.maxCandidates, 2)
  const plan = () => predictionPlan(next.current, { user: 'continue' }, 3, 900, true)
  assert.deepEqual(plan(), { timeoutMs: 1500, maxCandidates: 1, reasoningEffort: 'auto', contextTurns: 2, maxInputChars: 900, memoryEnabled: false })
  next.applyPatch({ strategy: 'deep' })
  assert.equal(plan().reasoningEffort, 'medium')
  assert.equal(plan().contextTurns, 3)
  assert.equal(plan().memoryEnabled, true)
  next.applyPatch({ reasoningEffort: 'low' })
  assert.equal(plan().reasoningEffort, 'low')
  next.applyPatch({ strategy: 'balanced' })
  assert.equal(plan().maxCandidates, 2)
  assert.equal(plan().timeoutMs, 1500)
})

test('new groups beyond capacity still count toward totals', () => {
  const { store } = accounting()
  assert.equal(store.summary().modelsAtCapacity, false)
  for (let i = 0; i < 129; i++) {
    const ticket = store.reserve(variant, { ...model, model: 'model-' + i })
    ticket.usage({ inputTokens: 1000 })
  }
  const s = store.summary()
  assert.equal(s.modelsAtCapacity, true)
  assert.equal(s.models.length, 128)
  assert.equal(s.today.dispatched, 129)
  assert.equal(s.totals.tokens.input, 129000)
  store.reset()
  assert.equal(store.summary().modelsAtCapacity, false)
})
