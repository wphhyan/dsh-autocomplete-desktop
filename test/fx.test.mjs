import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { Readable } from 'node:stream'
import { createFxRate, parseFxPayload } from '../src/fx.js'
import { apply } from '../index.js'

const erPayload = { result: 'success', base_code: 'USD', rates: { CNY: 7.2 }, time_last_update_unix: 1700000000 }
const frankfurterPayload = { base: 'USD', date: '2026-12-28', rates: { CNY: 7.1 } }

test('parseFxPayload accepts both public shapes and rejects invalid rates', () => {
  assert.deepEqual(parseFxPayload(erPayload), { rate: 7.2, providerUpdatedAt: 1700000000000 })
  assert.deepEqual(parseFxPayload(frankfurterPayload), { rate: 7.1, providerUpdatedAt: Date.parse('2026-12-28') })
  assert.equal(parseFxPayload(null), null)
  assert.equal(parseFxPayload({ base_code: 'EUR', rates: { CNY: 7 } }), null)
  assert.equal(parseFxPayload({ base_code: 'USD', rates: { CNY: 0 } }), null)
  assert.equal(parseFxPayload({ base_code: 'USD', rates: {} }), null)
  assert.equal(parseFxPayload({ base: 'USD', rates: { CNY: -1 } }), null)
})

test('fx rate caches on disk, refreshes, falls back across sources and keeps stale cache offline', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ca-fx-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const cacheFile = path.join(dir, 'fx.json')
  let primaryOk = true
  const calls = { primary: 0, fallback: 0 }
  const fetchImpl = async (url) => {
    if (String(url).includes('primary')) {
      calls.primary += 1
      if (!primaryOk) return { ok: false, status: 503 }
      return { ok: true, json: async () => erPayload }
    }
    calls.fallback += 1
    return { ok: true, json: async () => frankfurterPayload }
  }
  const fx = createFxRate({
    fetchImpl, sourceUrl: 'https://primary.test/latest', fallbackUrl: 'https://fallback.test/latest',
    cacheFile, ttlMs: 3600_000,
  })
  t.after(() => fx.dispose())
  const first = await fx.getRate()
  assert.equal(first.ok, true)
  assert.equal(first.base, 'USD')
  assert.equal(first.quote, 'CNY')
  assert.equal(first.rate, 7.2)
  assert.equal(first.source, 'primary.test')
  assert.equal(first.stale, false)
  assert.equal(first.providerUpdatedAt, 1700000000000)
  const cached = await fx.getRate()
  assert.equal(cached.rate, 7.2)
  assert.equal(calls.primary, 1, 'fresh cache avoids another fetch')
  const refreshed = await fx.getRate({ refresh: true })
  assert.equal(refreshed.rate, 7.2)
  assert.equal(calls.primary, 2)
  // Primary fails: the second public source is used.
  primaryOk = false
  const fallback = await fx.getRate({ refresh: true })
  assert.equal(fallback.ok, true)
  assert.equal(fallback.rate, 7.1)
  assert.equal(fallback.source, 'fallback.test')
  assert.equal(fallback.stale, false)
  assert.equal(calls.fallback, 1)
  // Both sources down: the on-disk cache is returned as stale.
  await new Promise(resolve => setTimeout(resolve, 40))
  const bothDown = async () => ({ ok: false, status: 503 })
  const fx2 = createFxRate({
    fetchImpl: bothDown, sourceUrl: 'https://primary.test/latest', fallbackUrl: 'https://fallback.test/latest', cacheFile,
  })
  t.after(() => fx2.dispose())
  const stale = await fx2.getRate({ refresh: true })
  assert.equal(stale.ok, true)
  assert.equal(stale.rate, 7.1)
  assert.equal(stale.stale, true)
  assert.equal(stale.error, 'FX_FETCH_FAILED')
  // No cache at all: explicit failure, no fabricated rate.
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ca-fx-empty-'))
  t.after(() => fs.rmSync(emptyDir, { recursive: true, force: true }))
  const fx3 = createFxRate({
    fetchImpl: bothDown, sourceUrl: 'https://primary.test/latest', fallbackUrl: 'https://fallback.test/latest',
    cacheFile: path.join(emptyDir, 'fx.json'),
  })
  t.after(() => fx3.dispose())
  const failed = await fx3.getRate()
  assert.equal(failed.ok, false)
  assert.equal(failed.error, 'FX_FETCH_FAILED')
  assert.equal(failed.rate, null)
})

test('/composer-autocomplete/fx route serves the live rate with HTTP status', async t => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(erPayload))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const routes = new Map()
  const dispose = apply({
    logger: { info() {}, warn() {} },
    webServer: { register({ path, handler }) { routes.set(path, handler); return () => routes.delete(path) } },
    on() { return () => {} },
    get() { return undefined },
    llm: {},
  }, {
    configFile: false, statsFile: false, priceCacheFile: false, fxCacheFile: false,
    fxSourceUrl: `http://127.0.0.1:${server.address().port}/latest/USD`,
  })
  t.after(() => dispose())
  const req = Readable.from([])
  req.method = 'GET'
  req.url = '/composer-autocomplete/fx'
  let code = 0
  let body = null
  await routes.get('/composer-autocomplete/fx')(req, { writeHead(c) { code = c }, end(t) { body = JSON.parse(t) } })
  assert.equal(code, 200)
  assert.equal(body.ok, true)
  assert.equal(body.rate, 7.2)
  assert.equal(body.base, 'USD')
  assert.equal(body.quote, 'CNY')
  assert.equal(body.source, '127.0.0.1')
  assert.equal(body.stale, false)
})
