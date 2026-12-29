import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { createPrivateSessions } from '../src/private-sessions.js'

const sha256 = value => createHash('sha256').update(value).digest('hex')
const encode = sessions => JSON.stringify({ version: 1, sessions, checksum: sha256(JSON.stringify(sessions)) })

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'private-sessions-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'private.json')
  const warnings = []
  const open = () => createPrivateSessions({ file, warn: (...args) => warnings.push(args) })
  const read = () => fs.readFileSync(file, 'utf8')
  return { file, dir, warnings, open, read }
}

test('leaving privacy restores live prediction only, including after restart', t => {
  const { open, file, read, warnings } = fixture(t)
  const sid = '敏感会话-📚-user'
  const first = open()
  assert.equal(first.persistent, true)
  assert.equal(first.readError, null)
  assert.equal(first.isPrivate(sid), false)
  assert.equal(first.excludesHistory(sid), false)
  assert.equal(fs.existsSync(file), false)
  assert.ok(first.setPrivate(sid, true))
  assert.ok(first.isPrivate(sid))
  assert.ok(first.excludesHistory(sid))
  assert.equal(first.excludesHistory('unrelated'), false)
  assert.equal(read().includes(sid), false)
  assert.deepEqual(JSON.parse(read()).sessions, [[sha256(sid), 'active']])
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600)
  const second = open()
  assert.ok(second.isPrivate(sid))
  assert.ok(second.setPrivate('second session', true))
  assert.ok(second.setPrivate(sid, false))
  assert.equal(second.isPrivate(sid), false)
  assert.ok(second.excludesHistory(sid))
  const third = open()
  assert.ok(third.isPrivate('second session'))
  assert.equal(third.isPrivate(sid), false)
  assert.ok(third.excludesHistory(sid))
  assert.ok(third.setPrivate(sid, true))
  assert.ok(open().isPrivate(sid))
  assert.deepEqual(warnings, [])
})

test('memory mode is isolated and refuses ambiguous session IDs and invalid flags', () => {
  const store = createPrivateSessions({ file: false })
  assert.equal(store.persistent, false)
  for (const sid of [null, undefined, [], 1, {}, '', ' ', '\0x', 'a\rb', '\udfff', 'A'.repeat(4097)]) {
    assert.ok(store.isPrivate(sid))
    assert.ok(store.excludesHistory(sid))
    assert.equal(store.setPrivate(sid, true), false)
  }
  for (const enabled of [0, 1, 'true', 'false', null]) {
    assert.equal(store.setPrivate('ok', enabled), false)
  }
  assert.equal(store.isPrivate('ok'), false)
  assert.ok(store.setPrivate('__proto__', true))
  assert.ok(store.isPrivate('__proto__'))
  assert.equal(createPrivateSessions({ file: false }).isPrivate('__proto__'), false)
})

test('malformed and oversized files block all sessions without writes or sensitive log details', t => {
  const { file, open, read, warnings } = fixture(t)
  const row = [sha256('secret-id'), 'active']
  for (const raw of [
    '', 'null', '{}', '{bad format', '{"version":1}', encode([['secret-id', 'active']]),
    encode([[row[0], 'invalid']]), encode([row, row]), encode([row]).replace('active', 'excluded'),
    encode(Array(10001).fill(row)), ' '.repeat(1024 * 1024 + 1),
  ]) {
    fs.writeFileSync(file, raw)
    const store = open()
    assert.equal(store.readError, 'PRIVACY_READ_FAILED')
    assert.ok(store.isPrivate('unrelated'))
    assert.ok(store.excludesHistory('unrelated'))
    assert.equal(store.setPrivate('secret-id', true), false)
    assert.equal(read(), raw)
    fs.writeFileSync(file, encode([row]))
    assert.equal(store.setPrivate('secret-id', false), false)
    assert.ok(store.isPrivate('unrelated'))
    assert.equal(open().isPrivate('unrelated'), false)
  }
  assert.ok(warnings.length)
  assert.ok(!JSON.stringify(warnings).includes('secret-id'))
})

test('rename failure rolls back additions and removals, permits a retry and cleans up', t => {
  const { open, file, read, dir, warnings } = fixture(t)
  const store = open()
  store.setPrivate('secret-id', true)
  const before = read()
  const rename = fs.renameSync
  fs.renameSync = function (source, dest) {
    if (dest === file) throw new Error('secret-id')
    return rename.call(fs, source, dest)
  }
  try {
    assert.equal(store.setPrivate('secret-id', false), false)
    assert.ok(store.isPrivate('secret-id'))
    assert.equal(store.setPrivate('new', true), false)
    assert.equal(store.excludesHistory('new'), false)
    assert.equal(store.lastSaveError, 'PRIVACY_WRITE_FAILED')
    assert.equal(read(), before)
    assert.deepEqual(fs.readdirSync(dir), [path.basename(file)])
  } finally { fs.renameSync = rename }
  assert.ok(store.setPrivate('new', false))
  assert.equal(open().isPrivate('new'), false)
  assert.ok(open().excludesHistory('new'))
  assert.ok(store.setPrivate('secret-id', false))
  assert.equal(store.lastSaveError, null)
  assert.equal(open().isPrivate('secret-id'), false)
  assert.ok(open().excludesHistory('secret-id'))
  assert.ok(!JSON.stringify(warnings).includes('secret-id'))
})

test('stale writers fail closed and preserve externally changed state', t => {
  const { open, read } = fixture(t)
  const a = open(), b = open()
  assert.ok(a.setPrivate('private', true))
  const before = read()
  assert.equal(b.setPrivate('other', true), false)
  assert.equal(b.readError, 'PRIVACY_READ_FAILED')
  assert.ok(b.isPrivate('other'))
  assert.equal(read(), before)
})

test('entry limit refuses additions without evicting privacy or preventing exits', t => {
  const { file, open, read } = fixture(t)
  const entries = Array.from({ length: 10000 }, (_, i) => [sha256(String(i)), 'active'])
  const raw = encode(entries)
  fs.writeFileSync(file, raw)
  const store = open()
  assert.equal(store.readError, null)
  assert.equal(store.setPrivate('extra', true), false)
  assert.equal(store.lastSaveError, 'PRIVACY_LIMIT')
  assert.equal(read(), raw)
  assert.ok(store.setPrivate('0', false))
  const after = open()
  assert.ok(after.excludesHistory('0'))
  assert.equal(after.isPrivate('0'), false)
  assert.ok(after.isPrivate('9999'))
})
