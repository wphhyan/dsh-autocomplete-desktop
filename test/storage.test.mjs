import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { createConfigStore } from '../src/config.js'
import { createStatsStore, localDayKey } from '../src/stats.js'

const variant = 'turns=3;memory=on;prompt=V2.7'
const model = { provider: 'local', model: 'chosen' }
const limits = { timeoutMs: 8000, maxCandidates: 2 }

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'autocomplete-storage-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const configFile = path.join(dir, 'config.json')
  const statsFile = path.join(dir, 'stats.json')
  const warnings = []
  const warn = (...args) => warnings.push(args)
  const config = () => createConfigStore({ configFile }, { warn })
  const stats = () => createStatsStore({ statsFile }, { warn, isDisposed: () => false })
  function seed() {
    fs.writeFileSync(configFile, JSON.stringify({ ...model, ...limits }))
    const first = stats()
    first.reserve(variant, model).usage({ inputTokens: 1000 })
    first.mark(variant, localDayKey(), 'shown', 500)
    first.recordOutcome({ variant, outcome: 'PREDICTED', latencyMs: 500 })
    assert.ok(first.flush().ok)
  }
  function fault(code, run) {
    const read = fs.readFileSync
    fs.readFileSync = function (file, ...args) {
      if (file === configFile || file === statsFile) throw Object.assign(new Error(file), { code })
      return read.call(fs, file, ...args)
    }
    try { return run() } finally { fs.readFileSync = read }
  }
  return { dir, configFile, statsFile, config, stats, warnings, seed, fault }
}

test('missing files permit first writes and healthy stores ignore retries', t => {
  const f = fixture(t)
  const config = f.config()
  const stats = f.stats()
  assert.equal(config.readError, null)
  assert.equal(stats.readError, null)
  assert.deepEqual(fs.readdirSync(f.dir), [])
  assert.equal(config.applyPatch(model).persisted, true)
  stats.reserve(variant, model)
  assert.ok(stats.retryRead())
  assert.ok(stats.flush().ok)
  assert.equal(f.config().current.provider, model.provider)
  assert.equal(f.stats().summary().totals.dispatched, 1)
})

for (const code of ['EACCES', 'EIO']) {
  test(code + ' blocks writes until the original files are recovered', t => {
    const f = fixture(t)
    f.seed()
    const original = [f.configFile, f.statsFile].map(file => fs.readFileSync(file))
    const [config, stats] = f.fault(code, () => [f.config(), f.stats()])
    assert.equal(config.readError, 'CONFIG_READ_FAILED')
    assert.equal(stats.readError, 'STATS_READ_FAILED')
    assert.equal(stats.summary().storage.lastSaveError, 'STATS_READ_FAILED')
    f.fault(code, () => {
      assert.equal(config.retryRead(), false)
      assert.equal(stats.retryRead(), false)
    })
    for (const patch of [{ timeoutMs: 5000 }, { reset: true }]) {
      const result = config.applyPatch(patch)
      assert.equal(result.error, 'CONFIG_READ_FAILED')
      assert.equal(result.persisted, false)
    }
    assert.equal(stats.summary().totals.dispatched, 0)
    assert.equal(stats.reset().error, 'STATS_READ_FAILED')
    assert.equal(stats.epoch, 0)
    assert.equal(stats.flush().error, 'STATS_READ_FAILED')
    assert.deepEqual([f.configFile, f.statsFile].map(file => fs.readFileSync(file)), original)
    assert.ok(!JSON.stringify([f.warnings, stats.summary(), config.snapshot()]).includes(f.dir))
    assert.ok(config.retryRead())
    assert.ok(stats.retryRead())
    assert.equal(config.readError, null)
    assert.equal(stats.readError, null)
    assert.equal(stats.summary().storage.lastSaveError, null)
    assert.equal(stats.summary().today.dispatched, 1)
    assert.equal(config.applyPatch({ timeoutMs: 5000 }).persisted, true)
    const resumed = f.config()
    for (const [key, value] of Object.entries({ ...model, ...limits, timeoutMs: 5000 })) {
      assert.equal(resumed.current[key], value)
    }
  })
}

test('calls during a stats read outage stay in memory and merge once on retry', async t => {
  const f = fixture(t)
  f.seed()
  const original = fs.readFileSync(f.statsFile)
  const stats = f.fault('EIO', f.stats)
  const ticket = stats.reserve(variant, model)
  ticket.usage({ inputTokens: 500 })
  stats.recordOutcome({ variant, outcome: 'PREDICTED', latencyMs: 500 })
  stats.mark(variant, localDayKey(), 'shown', 500)
  await new Promise(resolve => setTimeout(resolve, 250))
  assert.deepEqual(fs.readFileSync(f.statsFile), original, 'debounced save must not overwrite the unread file')
  assert.equal(stats.reset().error, 'STATS_READ_FAILED')
  assert.equal(stats.summary().today.dispatched, 1)
  assert.equal(f.fault('EIO', () => stats.retryRead()), false)
  assert.ok(stats.retryRead())
  assert.ok(stats.retryRead())
  ticket.usage({ outputTokens: 100 })
  assert.equal(stats.flush().ok, true)
  const { totals, today, variants } = f.stats().summary()
  for (const bucket of [totals, today, variants[0]]) {
    assert.equal(bucket.dispatched, 2)
    assert.equal(bucket.tokens.input, 1500)
    assert.equal(bucket.tokens.output, 100)
    assert.equal(bucket.tokens.callsWithUsage, 2)
    assert.equal(bucket.outcomes.PREDICTED, 2)
    assert.equal(bucket.displayP95, 500)
  }
})

test('invalid config is preserved for repair and malformed stats are quarantined before use', t => {
  const f = fixture(t)
  for (const raw of ['{broken', '[]', 'null']) {
    fs.writeFileSync(f.configFile, raw)
    const config = f.config()
    assert.equal(config.applyPatch({ reset: true }).error, 'CONFIG_READ_FAILED')
    assert.equal(fs.readFileSync(f.configFile, 'utf8'), raw)
    fs.writeFileSync(f.configFile, JSON.stringify(model))
    assert.ok(config.retryRead())
    assert.equal(config.current.model, model.model)
  }
  fs.writeFileSync(f.statsFile, '{broken')
  const stats = f.stats()
  assert.equal(stats.readError, null)
  assert.equal(stats.summary().storage.corruptBackupCreated, true)
  const backup = fs.readdirSync(f.dir).find(name => name.includes('.corrupt-'))
  assert.equal(fs.readFileSync(path.join(f.dir, backup), 'utf8'), '{broken')
  assert.ok(stats.flush().ok)
  assert.equal(f.stats().summary().totals.dispatched, 0)
})

test('config recovery cannot reset a valid or unreadable file and requires a successful backup', t => {
  const f = fixture(t)
  f.seed()
  const original = fs.readFileSync(f.configFile)
  const config = f.fault('EIO', f.config)
  assert.equal(f.fault('EACCES', () => config.backupAndReset()).ok, false)
  assert.equal(config.backupAndReset().ok, false, 'a recovered file needs a retry, not a reset')
  assert.deepEqual(fs.readFileSync(f.configFile), original)
  assert.ok(config.retryRead())
  assert.equal(config.backupAndReset().ok, false)

  const broken = Buffer.from([123, 34, 255, 0])
  fs.writeFileSync(f.configFile, broken)
  const locked = f.config()
  const write = fs.writeFileSync
  try {
    fs.writeFileSync = (file, ...args) => {
      if (file.includes('.corrupt-')) throw new Error(f.configFile)
      return write.call(fs, file, ...args)
    }
    assert.equal(locked.backupAndReset().error, 'CONFIG_WRITE_FAILED')
  } finally { fs.writeFileSync = write }
  assert.equal(locked.readError, 'CONFIG_READ_FAILED')
  assert.deepEqual(fs.readFileSync(f.configFile), broken)
  assert.ok(locked.backupAndReset().ok)
  assert.equal(locked.readError, null)
  assert.equal(locked.lastSaveError, null)
  const backup = fs.readdirSync(f.dir).find(name => name.startsWith('config.json.corrupt-'))
  assert.deepEqual(fs.readFileSync(path.join(f.dir, backup)), broken)
  assert.equal(f.config().current.provider, 'auto')
  assert.equal(locked.applyPatch(model).persisted, true)
})

test('a config repaired during backup is not overwritten by the pending reset', t => {
  const f = fixture(t)
  fs.writeFileSync(f.configFile, '{broken')
  const config = f.config()
  const write = fs.writeFileSync
  try {
    fs.writeFileSync = (file, ...args) => {
      write.call(fs, file, ...args)
      if (file.includes('.corrupt-')) write.call(fs, f.configFile, JSON.stringify(model))
    }
    assert.equal(config.backupAndReset().ok, false)
  } finally { fs.writeFileSync = write }
  assert.equal(config.readError, 'CONFIG_READ_FAILED')
  assert.equal(fs.readFileSync(f.configFile, 'utf8'), JSON.stringify(model))
  assert.ok(config.retryRead())
  assert.equal(config.current.model, model.model)
  assert.equal(config.lastSaveError, null)
})

test('a failed quarantine must not later move or overwrite a repaired file on exit', t => {
  const f = fixture(t)
  fs.writeFileSync(f.statsFile, '{broken')
  const rename = fs.renameSync
  let stats
  try {
    fs.renameSync = () => { throw new Error(f.statsFile) }
    stats = f.stats()
  } finally { fs.renameSync = rename }
  assert.equal(stats.readError, 'STATS_READ_FAILED')
  assert.equal(stats.summary().storage.corruptBackupCreated, false)
  assert.equal(stats.summary().storage.loadedFromCorrupt, false)
  const repaired = '{"totals":{"dispatched":3}}'
  fs.writeFileSync(f.statsFile, repaired)
  assert.equal(stats.flush().error, 'STATS_READ_FAILED')
  assert.equal(fs.readFileSync(f.statsFile, 'utf8'), repaired)
  assert.ok(stats.retryRead())
  assert.equal(stats.summary().totals.dispatched, 3)
})

test('invalid runtime limits preserve the original configuration', t => {
  const f = fixture(t)
  for (const value of [{ timeoutMs: -1 }, { maxCandidates: 9 }, { strategy: 'bogus' }, { fallback: 'bogus' }]) {
    const raw = JSON.stringify(value)
    fs.writeFileSync(f.configFile, raw)
    const config = f.config()
    assert.equal(config.readError, 'CONFIG_READ_FAILED')
    assert.equal(config.applyPatch({ timeoutMs: 5000 }).status, 503)
    assert.equal(fs.readFileSync(f.configFile, 'utf8'), raw)
  }
})

test('malformed current daily usage pauses stats persistence until recovery', t => {
  const f = fixture(t)
  for (const row of [null, { dispatched: 'bad' }, { dispatched: -1 }]) {
    const raw = JSON.stringify({ days: { [localDayKey()]: row } })
    fs.writeFileSync(f.statsFile, raw)
    const stats = f.stats()
    assert.equal(stats.readError, 'STATS_READ_FAILED')
    assert.equal(stats.flush().ok, false)
    assert.equal(fs.readFileSync(f.statsFile, 'utf8'), raw)
    fs.writeFileSync(f.statsFile, JSON.stringify({ days: { [localDayKey()]: { dispatched: 1 } } }))
    assert.ok(stats.retryRead())
    assert.equal(stats.readError, null)
    assert.equal(stats.summary().today.dispatched, 1)
  }
})

test('failed stats reset preserves in-memory counters and epoch; oversized files are rejected', t => {
  const f = fixture(t)
  const stats = f.stats()
  stats.reserve(variant, model)
  assert.ok(stats.flush().ok)
  const beforeEpoch = stats.epoch
  const rename = fs.renameSync
  fs.renameSync = () => { throw new Error('disk full') }
  try {
    const res = stats.reset()
    assert.equal(res.ok, false)
    assert.equal(res.error, 'STATS_WRITE_FAILED')
  } finally {
    fs.renameSync = rename
  }
  assert.equal(stats.epoch, beforeEpoch)
  assert.equal(stats.summary().totals.dispatched, 1)

  const bigCfg = path.join(f.dir, 'big-config.json')
  fs.writeFileSync(bigCfg, ' '.repeat(2 * 1024 * 1024 + 10))
  const cfgStore = createConfigStore({ configFile: bigCfg }, { warn() {} })
  assert.equal(cfgStore.readError, 'CONFIG_READ_FAILED')

  const bigStats = path.join(f.dir, 'big-stats.json')
  fs.writeFileSync(bigStats, ' '.repeat(8 * 1024 * 1024 + 10))
  const bigStatsStore = createStatsStore({ statsFile: bigStats }, { warn() {}, isDisposed: () => false })
  assert.equal(bigStatsStore.readError, 'STATS_READ_FAILED')
})

test('sync stats reset cancels pending debounced save without stale overwrite', async t => {
  const f = fixture(t)
  const stats = f.stats()
  stats.reserve(variant, model)
  assert.equal(stats.reset().ok, true)
  await new Promise(r => setTimeout(r, 220))
  assert.equal(f.stats().summary().totals.dispatched, 0)
})

test('oversized legal JSON config can be backed up and reset without reading into memory', t => {
  const f = fixture(t)
  const pad = ' '.repeat(2 * 1024 * 1024 + 64)
  fs.writeFileSync(f.configFile, JSON.stringify({ provider: 'auto', model: 'auto' }) + pad)
  const store = f.config()
  assert.equal(store.readError, 'CONFIG_READ_FAILED')
  const res = store.backupAndReset()
  assert.equal(res.ok, true)
  assert.equal(res.persistent, true)
  assert.equal(store.readError, null)
  const backup = fs.readdirSync(f.dir).find(name => name.includes('.corrupt-'))
  assert.ok(backup, 'creates backup file for oversized config')
  assert.ok(fs.statSync(path.join(f.dir, backup)).size > 2 * 1024 * 1024)
  assert.equal(f.config().readError, null)
})
