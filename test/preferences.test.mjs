import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { createPreferences } from '../src/preferences.js'

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'expression-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'profile.json')
  return { file, open: () => createPreferences({ file }) }
}

test('learn only dominant, enumerated traits with sufficient samples', () => {
  const prefs = createPreferences({ file: false })
  const before = prefs.snapshot()
  assert.equal(before.meanLength, null)
  assert.equal(before.shortRate, null)
  assert.equal(before.questionRate, null)
  assert.equal(before.punctuationRate, null)
  assert.equal(before.persistent, false)
  for (const bad of [1, undefined, {}, '', '   ', '😀'.repeat(8001)]) prefs.observe(bad)
  for (let i = 0; i < 6; i++) prefs.observe(' 🧪代号42？ ')
  prefs.observe('a'.repeat(13))
  assert.equal(prefs.hint('zh'), '')
  prefs.observe('b'.repeat(41))
  const view = prefs.snapshot()
  assert.equal(view.samples, 8)
  assert.equal(view.shortRate, 0.75)
  assert.equal(view.questionRate, 0.75)
  assert.equal(view.punctuationRate, 0.75)
  assert.equal(view.meanLength, (6 * 6 + 13 + 41) / 8)
  assert.match(prefs.hint('zh'), /简短.*问句/)
  assert.match(prefs.hint('en'), /brief.*questions/)
  for (const lang of ['zh', 'en']) assert.doesNotMatch(prefs.hint(lang), /代号|\d|🧪/)
  prefs.observe('c'.repeat(41))
  assert.equal(prefs.hint('zh'), '', 'no strong trend')
  assert.equal(prefs.reset(), true)
  assert.deepEqual(prefs.snapshot(), before)
})

test('feedback uses length buckets and excludes unmeasured or invalid outcomes', () => {
  const prefs = createPreferences({ file: false })
  prefs.feedback({ length: 12, kind: 'ignored' })
  prefs.feedback({ text: '😀'.repeat(12), kind: 'unchanged' })
  prefs.feedback({ length: 13, kind: 'edited', retainedChars: 0 })
  prefs.feedback({ length: 40, kind: 'edited', retainedChars: 1 })
  prefs.feedback({ length: 41, kind: 'unchanged' })
  prefs.feedback({ length: 41, kind: 'edited', retainedChars: 0, measured: false })
  prefs.feedback({ length: 1, kind: 'edited', retainedChars: 2 })
  prefs.feedback({ length: 1, kind: 'edited' })
  prefs.feedback({ length: '1', kind: 'unchanged' })
  prefs.feedback({ length: 1, kind: 'unexpected' })
  const view = prefs.snapshot()
  assert.deepEqual(view.byLength, {
    short: { resolved: 2, effective: 1, rewritten: 0 },
    medium: { resolved: 2, effective: 1, rewritten: 1 },
    long: { resolved: 1, effective: 1, rewritten: 0 },
  })
  view.byLength.medium.rewritten = 999
  assert.equal(prefs.snapshot().byLength.medium.rewritten, 1)
  assert.equal(prefs.snapshot().samples, 0)
  assert.equal(prefs.hint('en'), '')
})

test('aggregate file contains only numbers, persists across reload, and reset defeats delayed saves', async t => {
  const { file, open } = fixture(t)
  const prefs = open()
  assert.equal(fs.existsSync(file), false)
  for (let i = 0; i < 8; i++) prefs.observe('private-token-do-not-keep')
  prefs.feedback({ text: 'other-private-value', kind: 'ignored' })
  assert.equal(prefs.flush(), true)
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600)
  const raw = fs.readFileSync(file, 'utf8')
  assert.doesNotMatch(raw, /private|token|keep/)
  const numeric = v => typeof v === 'object' ? Object.values(v).every(numeric) : Number.isSafeInteger(v) && v >= 0
  assert.ok(numeric(JSON.parse(raw)))
  assert.deepEqual(open().snapshot(), prefs.snapshot())
  assert.match(open().hint('en'), /omits final punctuation/)
  prefs.observe('sample')
  assert.equal(prefs.reset(), true)
  await delay(250)
  assert.equal(open().snapshot().samples, 0)
  assert.equal(open().snapshot().byLength.medium.resolved, 0)
})

test('stale pending writer does not undo a reset from another store', t => {
  const { open } = fixture(t)
  const prefs = open()
  prefs.observe('message')
  assert.equal(prefs.flush(), true)
  const stale = open()
  stale.observe('another')
  assert.equal(prefs.reset(), true)
  assert.equal(stale.flush(), false)
  assert.equal(stale.snapshot().lastSaveError, 'PREFERENCES_WRITE_FAILED')
  assert.equal(open().snapshot().samples, 0)
})

test('invalid profiles are never overwritten by observations and can be cleared explicitly', t => {
  const { file, open } = fixture(t)
  const initial = open()
  initial.reset()
  const base = JSON.parse(fs.readFileSync(file, 'utf8'))
  for (const bad of ['broken', 'null', '[]', 'x'.repeat(4097), JSON.stringify({ ...base, foreign: 'secret' }),
    JSON.stringify({ ...base, samples: -1 }), JSON.stringify({ ...base, samples: 1.2 }),
    JSON.stringify({ ...base, version: 2 }), JSON.stringify({ ...base, questions: 1 }),
    JSON.stringify({ ...base, samples: 1, lengthSum: 12 })]) {
    fs.writeFileSync(file, bad)
    const failed = open()
    assert.equal(failed.snapshot().readError, 'PREFERENCES_READ_FAILED')
    failed.observe('ignored')
    assert.equal(failed.flush(), false)
    assert.equal(fs.readFileSync(file, 'utf8'), bad)
    assert.equal(failed.reset(), true)
    assert.equal(open().snapshot().readError, null)
  }
})

test('failed clear is visible and does not report an empty profile', t => {
  const { file, open } = fixture(t)
  const prefs = open()
  for (let i = 0; i < 8; i++) prefs.observe('测试')
  assert.equal(prefs.flush(), true)
  fs.renameSync(file, file + '.saved')
  fs.mkdirSync(file)
  assert.equal(prefs.reset(), false)
  assert.equal(prefs.snapshot().samples, 8)
  assert.equal(prefs.snapshot().lastSaveError, 'PREFERENCES_WRITE_FAILED')
  assert.equal(prefs.hint('zh'), '')
  fs.rmdirSync(file)
  assert.equal(prefs.reset(), true)
  assert.equal(prefs.snapshot().samples, 0)
  assert.equal(prefs.snapshot().lastSaveError, null)
})

test('subsequent observations update the same profile and changed paths are protected', t => {
  const { file, open } = fixture(t)
  const prefs = open()
  for (let i = 1; i <= 3; i++) {
    prefs.observe('又一条消息！')
    assert.equal(prefs.flush(), true)
    assert.equal(open().snapshot().samples, i)
  }
  fs.writeFileSync(file, '{truncated')
  prefs.observe('secret')
  assert.equal(prefs.flush(), false)
  assert.equal(fs.readFileSync(file, 'utf8'), '{truncated')
  assert.equal(prefs.reset(), true)
  assert.equal(open().snapshot().samples, 0)
})
