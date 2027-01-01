import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ZH, EN } from '../client/locale.js'
import {
  CONTEXT_TURNS_DEFAULT,
  CONTEXT_TURNS_MAX,
  CONTEXT_TURNS_MIN,
  PREDICTION_ERROR_CODES,
  REASONING_EFFORTS,
  VARIANT_KEY_RE,
  VARIANT_KEY_SOURCE,
  formatVariantKey,
} from '../src/contract.js'
import { PROMPT_VERSION } from '../src/prompt.js'
import { clampContextTurns, isValidContextTurns } from '../src/provenance.js'

const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8')
const client = read('client.js')
const host = read('index.js')
const predictor = read('src/predictor.js')
const stats = read('src/stats.js')
const config = read('src/config.js')

function stringArray(source, name) {
  const m = new RegExp('const ' + name + ' = \\[([^\\]]*)\\]').exec(source)
  assert.ok(m, 'missing ' + name)
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1])
}

function intConst(source, name) {
  const m = new RegExp('const ' + name + ' = (\\d+)').exec(source)
  assert.ok(m, 'missing ' + name)
  return Number(m[1])
}

test('settings navigation and disclosure labels exist in both locales', () => {
  for (const key of ['settingsGroup', 'modelGroup', 'qualityNav', 'jumpNav', 'detailsTitle', 'statsVariants', 'statsRedactions', 'statsExport', 'statsExportTitle', 'statsExported']) {
    assert.ok(ZH[key] && EN[key], key)
  }
})

test('reasoning effort enum has one host source and the client renders the server list', () => {
  assert.deepEqual(stringArray(client, 'REASONING_EFFORTS'), REASONING_EFFORTS)
  // The embedded list is only a pre-load fallback; once /config responds the
  // client renders and validates against the list the host sent.
  assert.match(client, /reasoningEfforts: REASONING_EFFORTS/)
  assert.match(client, /const reasoningEfforts = Array\.isArray\(j\.reasoningEfforts\)/)
  assert.match(client, /cfgUi\.reasoningEfforts\.includes\(cfgUi\.reasoningEffort\)/)
  assert.match(client, /cfgUi\.reasoningEfforts\.map\(key =>/)
  assert.match(host, /reasoningEfforts: \[\.\.\.REASONING_EFFORTS\]/)
})

test('context turn bounds match between host, config defaults and the client', () => {
  assert.equal(intConst(client, 'CONTEXT_TURNS_MIN'), CONTEXT_TURNS_MIN)
  assert.equal(intConst(client, 'CONTEXT_TURNS_MAX'), CONTEXT_TURNS_MAX)
  assert.equal(intConst(client, 'DEFAULT_TURNS'), CONTEXT_TURNS_DEFAULT)
  // The client builds its 1..5 selector from the bounds instead of a literal list.
  assert.match(client, /Array\.from\(\{ length: CONTEXT_TURNS_MAX - CONTEXT_TURNS_MIN \+ 1 \}/)
  assert.match(host, /isValidContextTurns\(body\.contextTurns\)/)
  for (const n of [CONTEXT_TURNS_MIN, CONTEXT_TURNS_DEFAULT, CONTEXT_TURNS_MAX]) {
    assert.equal(isValidContextTurns(n), true)
    assert.equal(clampContextTurns(n), n)
  }
  assert.equal(isValidContextTurns(CONTEXT_TURNS_MIN - 1), false)
  assert.equal(isValidContextTurns(CONTEXT_TURNS_MAX + 1), false)
  assert.equal(isValidContextTurns(2.5), false)
  assert.equal(isValidContextTurns(String(CONTEXT_TURNS_DEFAULT)), false)
  assert.equal(clampContextTurns(CONTEXT_TURNS_MAX + 1), CONTEXT_TURNS_DEFAULT)
  assert.equal(clampContextTurns(CONTEXT_TURNS_MIN - 1), CONTEXT_TURNS_DEFAULT)
})

test('variant key format is shared and the client parses the same shape', () => {
  const m = /const VARIANT_KEY_RE = \/([^\n]+)\//.exec(client)
  assert.ok(m, 'client VARIANT_KEY_RE not found')
  assert.equal(new RegExp(m[1]).source, VARIANT_KEY_RE.source)
  assert.equal(VARIANT_KEY_SOURCE, VARIANT_KEY_RE.source)
  const key = formatVariantKey(3, true, PROMPT_VERSION)
  assert.equal(key, 'turns=3;memory=on;prompt=' + PROMPT_VERSION)
  const parsed = VARIANT_KEY_RE.exec(key)
  assert.deepEqual(parsed.slice(1), ['3', 'on', PROMPT_VERSION, undefined])
  assert.equal(VARIANT_KEY_RE.test('turns=5;memory=off;prompt=' + PROMPT_VERSION), true)
  assert.equal(VARIANT_KEY_RE.test('turns=5;memory=maybe;prompt=' + PROMPT_VERSION), false)
  assert.equal(VARIANT_KEY_RE.test('turns=5;memory=on;prompt=V2.7 extra'), false)
  assert.match(host, /formatVariantKey\(clampContextTurns\(turns\), memory, PROMPT_VERSION\)/)
  assert.match(stats, /VARIANT_KEY_RE\.test\(key\)/)
  assert.match(client, /VARIANT_KEY_RE\.exec\(String\(key \|\| ''\)\)/)
})

test('prediction error codes match between host producers, contract and client', () => {
  const start = client.indexOf('const predictionErrors = new Set([')
  assert.ok(start >= 0, 'client predictionErrors set not found')
  const block = client.slice(start, client.indexOf('])', start))
  const clientCodes = [...block.matchAll(/'([A-Z0-9_]+)'/g)].map(x => x[1])
  assert.deepEqual([...clientCodes].sort(), [...PREDICTION_ERROR_CODES].sort())
  // Every surfaced code has both localized messages.
  for (const code of PREDICTION_ERROR_CODES) {
    assert.ok(ZH[code] && EN[code], 'missing locale strings for ' + code)
  }
  // Literal codes passed to fail(...) in predictor must be declared in the contract.
  const failCodes = [...predictor.matchAll(/\bfail\(([^)]*)\)/g)]
    .flatMap(m => [...m[1].matchAll(/'([A-Z_]+)'/g)].map(x => x[1]))
  assert.ok(failCodes.includes('TIMEOUT') && failCodes.includes('LLM_UNAVAILABLE') && failCodes.includes('NO_SESSION_MODEL'))
  assert.ok(failCodes.includes('NO_MODEL') && failCodes.includes('NO_RESULT'))
  for (const code of failCodes) assert.ok(PREDICTION_ERROR_CODES.includes(code), 'fail code not in contract: ' + code)
  // Read-error codes come from the same set.
  const readCodes = [...(config + stats).matchAll(/readError = '([A-Z_]+)'/g)].map(m => m[1])
  for (const code of readCodes) {
    assert.ok(PREDICTION_ERROR_CODES.includes(code), 'producer code not in contract: ' + code)
  }
  // Provider error categories mapped by the predictor.
  const providerFn = predictor.slice(predictor.indexOf('export function providerErrorCode'), predictor.indexOf('export function errorFields'))
  const providerCodes = [...providerFn.matchAll(/return '([A-Z_]+)'/g)].map(m => m[1])
  assert.ok(providerCodes.length >= 5)
  for (const code of providerCodes) assert.ok(PREDICTION_ERROR_CODES.includes(code), 'provider code not in contract: ' + code)
})

test('market screenshot manifest lists existing assets and stays out of the npm package', () => {
  const manifest = JSON.parse(read('screenshots.json'))
  assert.ok(Array.isArray(manifest) && manifest.length > 0)
  for (const rel of manifest) {
    assert.equal(typeof rel, 'string')
    assert.ok(fs.existsSync(new URL('../' + rel, import.meta.url)), 'missing screenshot asset: ' + rel)
  }
  const pkg = JSON.parse(read('package.json'))
  assert.ok(!pkg.files.some(pattern => /screenshot/i.test(pattern)), 'screenshots are repo/market assets, not npm payload')
})

test('legacy billing fields in saved config.json and stats.json are silently ignored on upgrade', async t => {
  const { createConfigStore } = await import('../src/config.js')
  const { createStatsStore } = await import('../src/stats.js')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-legacy-upgrade-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const configFile = path.join(dir, 'config.json')
  const statsFile = path.join(dir, 'stats.json')
  fs.writeFileSync(configFile, JSON.stringify({
    version: 1, provider: 'deepseek', model: 'deepseek-chat', timeoutMs: 8000, maxCandidates: 2,
    priceInputPerM: 2, priceOutputPerM: 8, priceCacheReadPerM: 0.5, currency: '¥', baseCurrency: '¥',
    unitsPerBase: 1, rates: { '["deepseek","deepseek-chat"]': [2, 8, 0.5] }, dailyCalls: 100, dailyBudget: 5,
  }))
  fs.writeFileSync(statsFile, JSON.stringify({
    version: 1, updatedAt: Date.now(),
    totals: { predictions: 3, dispatched: 3, pricedCalls: 3, partialPricedCalls: 0, spend: 0.012, inputTokens: 1000 },
    days: { '2026-12-31': { predictions: 3, dispatched: 3, spend: 0.012 } },
    variants: {}, models: {},
  }))
  const cfg = createConfigStore({ configFile }, { warn() {} })
  assert.equal(cfg.readError, null)
  assert.equal(cfg.current.provider, 'deepseek')
  assert.equal(cfg.current.model, 'deepseek-chat')
  assert.equal(cfg.current.timeoutMs, 8000)
  assert.equal(cfg.current.maxCandidates, 2)
  assert.equal('currency' in cfg.current, false)
  assert.equal('dailyBudget' in cfg.current, false)
  const st = createStatsStore({ statsFile }, { isDisposed: () => false, warn() {} })
  assert.equal(st.readError, null)
  assert.equal(st.summary().totals.predictions, 3)
  assert.equal(st.summary().totals.tokens.input, 1000)
})

test('view revision changes for every new statistic even within a clock tick', async t => {
  const { createStatsStore } = await import('../src/stats.js')
  const clock = Date.now
  let now = new Date(2026, 10, 18, 12).getTime()
  Date.now = () => now
  t.after(() => { Date.now = clock })
  const store = createStatsStore({ statsFile: false }, { isDisposed: () => false, warn() {} })
  const key = () => JSON.stringify(store.snapshotKey())
  const before = key()
  const ticket = store.reserve('turns=1;memory=off;prompt=V2.7', { provider: 'p', model: 'm' })
  const reserved = key()
  assert.notEqual(reserved, before)
  ticket.usage({ inputTokens: 3 })
  const priced = key()
  assert.notEqual(priced, reserved)
  now += 86400000
  const tomorrow = key()
  assert.notEqual(tomorrow, priced)
  store.reset()
  assert.notEqual(key(), tomorrow)
})

test('conditional GET skips aggregation, preserves no-store and invalidates across restarts', async () => {
  const { conditionalJson } = await import('../src/http.js')
  const send = conditionalJson('host-a', 'stats')
  let calls = 0
  function read(handler, tag, key = 1) {
    const res = {
      writeHead(code, headers) { this.code = code; this.headers = headers },
      end(body) { this.body = body },
    }
    handler({ headers: { 'if-none-match': tag } }, res, key, () => ({ n: ++calls }))
    assert.equal(res.headers['Cache-Control'], 'no-store')
    return res
  }
  const first = read(send)
  const tag = first.headers.ETag
  assert.equal(first.code, 200)
  const cached = read(send, tag)
  assert.equal(cached.code, 304)
  assert.equal(cached.body, undefined)
  assert.equal(calls, 1)
  assert.equal(read(send, tag, 2).code, 200)
  assert.equal(read(conditionalJson('host-b', 'stats'), tag).code, 200)
  assert.equal(read(conditionalJson('host-a', 'config'), tag).code, 200)
})
