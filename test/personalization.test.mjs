import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { setImmediate as tick } from 'node:timers/promises'
import { apply } from '../index.js'

function files(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'autocomplete-local-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return { configFile: path.join(dir, 'config.json'), statsFile: path.join(dir, 'stats.json') }
}

const turn = (text, reply = '可以从三个角度梳理相关问题') => [
  { type: 'turn/start' },
  { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text }] } },
  { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: reply }] } } },
  { type: 'turn/end', data: { reason: { kind: 'completed' } } },
]

async function fixture(t, options = {}, stall = '') {
  const handlers = new Map()
  const reads = [], calls = [], logs = []
  let emit, release
  const gate = new Promise(resolve => { release = resolve })
  const dispose = apply({
    logger: { info: (...args) => logs.push(args), warn: (...args) => logs.push(args) },
    webServer: { register({ path, handler }) { handlers.set(path, handler) } },
    on(name, cb) { if (name === 'session/event') emit = cb },
    get(name) {
      if (name === 'sessionQuery') return { async readSession(sid) {
        reads.push(sid)
        if (stall === 'history') await gate
        return { events: turn('ARCHIVE_PRIVATE', 'ARCHIVE_DETAILS') }
      } }
    },
    llm: { async prepareCall(config, signal) {
      if (stall === 'prepare') await gate
      return { config, async *stream({ system, messages }) {
        calls.push({ system, input: messages[0].content[0].text, signal })
        if (stall === 'stream') await gate
        yield { type: 'text-delta', text: '具体怎么比较？' }
        yield { type: 'finish', reason: { kind: 'stop' } }
      } }
    } },
  }, { configFile: false, statsFile: false, model: 'fake', provider: 'local', ...options })
  t.after(() => { dispose(); release() })

  async function api(endpoint, body, sid = 'a', expected = 200) {
    const url = '/composer-autocomplete/' + endpoint
    const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : [])
    req.method = body ? 'POST' : 'GET'
    req.url = url + '?sessionId=' + encodeURIComponent(sid)
    let code, result
    await handlers.get(url)(req, {
      writeHead(status) { code = status },
      end(raw) { result = JSON.parse(raw) },
    })
    assert.equal(code, expected, JSON.stringify(result))
    return result
  }
  const { settingsEpoch: epoch } = await api('state', { init: true, enabled: true, predictOnOpen: false })
  const send = async (user, sid = 'a') => { live(turn(user), sid); await tick() }
  const live = (events, id = 'a') => events.forEach(event => emit({ id }, event))
  const open = (id = 'a') => api('suggestion', null, id)
  const privacy = async (privateSession, id = 'a', code = 200) => {
    const { privacyRevision } = await api('session-state', null, id)
    return api('privacy', { privateSession, sessionId: id, epoch, privacyRevision }, id, code)
  }
  const learn = personalization => api('config', { personalization })
  const profile = async () => (await api('config')).preferences
  const reset = () => api('preferences/reset', { action: 'reset', epoch })
  const accept = ({ suggestion }) => api('provenance', {
    kind: 'accept', text: suggestion.text, suggestionId: suggestion.id, sessionId: 'a', epoch,
  })
  return { epoch, reads, calls, logs, dispose, release, api, live, send, open, privacy, learn, profile, reset, accept }
}

test('opt-in learns only live completed messages and passes bounded style hints, never other session text', async t => {
  const storage = files(t)
  const h = await fixture(t, storage)
  assert.equal((await h.api('config')).config.personalization, false)
  await h.send('开启前？')
  await h.api('config', { personalization: 'true' }, 'a', 400)
  assert.equal((await h.profile()).samples, 0)
  assert.equal(fs.existsSync(storage.configFile + '.preferences.json'), false)
  const started = turn('中途开启？')
  h.live(started.slice(0, 2))
  await h.learn(true)
  h.live(started.slice(2))
  h.live([...turn('取消？').slice(0, 3), { type: 'turn/end' }])
  await h.api('pause', { sessionId: 'a', paused: true, epoch: h.epoch })
  await h.send('暂停期间？')
  await h.api('pause', { sessionId: 'a', paused: false, epoch: h.epoch })
  assert.equal((await h.profile()).samples, 0)
  for (let i = 0; i < 8; i++) await h.send('独有暗号' + i + '？')
  assert.equal((await h.profile()).samples, 8)
  assert.equal(h.calls.length, 0)
  h.dispose()

  const next = await fixture(t, storage)
  assert.equal((await next.api('config')).config.personalization, true)
  await next.open('b')
  await next.send('Can we review the milestones?', 'b')
  assert.equal(next.calls.length, 1)
  assert.match(next.calls[0].system, /brief phrasing.*questions/)
  assert.ok(next.calls[0].system.endsWith((await next.profile()).hints.en))
  assert.match((await next.open('b')).suggestion.variant, /\.style/)
  assert.doesNotMatch(JSON.stringify([next.calls, next.logs, await next.profile()]), /独有暗号/)
  const raw = fs.readFileSync(storage.configFile + '.preferences.json', 'utf8')
  assert.doesNotMatch(raw, /独有暗号|ARCHIVE|milestones|fake|具体怎么比较/)
  await next.learn(false)
  assert.equal((await next.open('b')).suggestion, null)
  await next.send('What about the timeline?', 'b')
  assert.doesNotMatch(next.calls.at(-1).system, /Style only/)
  assert.equal((await next.profile()).samples, 9)
})

test('Tab feedback is separate from writing samples and a reset invalidates all old receipts', async t => {
  const h = await fixture(t)
  await h.learn(true)
  await h.open()
  await h.send('怎么分析？')
  const first = await h.open()
  await h.accept(first)
  await h.send(first.suggestion.text)
  await h.accept(await h.open())
  await h.send('XYZ')
  const shown = await h.open()
  await h.api('shown', { sessionId: 'a', id: shown.suggestion.id, epoch: h.epoch })
  await h.send('更多信息？')
  const profile = await h.profile()
  assert.equal(profile.samples, 2)
  assert.deepEqual(profile.byLength.short, { resolved: 3, effective: 1, rewritten: 1 })
  const before = await h.open()
  await h.accept(before)
  await h.api('preferences/reset', { action: 'reset', epoch: 'stale' }, 'a', 409)
  await h.api('preferences/reset', { action: 'delete', epoch: h.epoch }, 'a', 400)
  assert.equal((await h.profile()).samples, 2)
  await h.reset()
  await h.send(before.suggestion.text)
  assert.equal((await h.profile()).samples, 0)
  assert.equal((await h.profile()).byLength.short.resolved, 0)
  assert.equal((await h.api('stats')).totals.quality.accepted, 3)
})

test('clearing the profile aborts an in-flight styled prediction and does not reissue it', async t => {
  const h = await fixture(t, {}, 'stream')
  await h.learn(true)
  for (let i = 0; i < 8; i++) await h.send('要点？', 'other')
  await h.open()
  await h.send('哪里？')
  assert.match(h.calls[0].system, /常用问句/)
  await h.reset()
  assert.equal(h.calls[0].signal.aborted, true)
  h.release()
  await tick()
  assert.equal((await h.open()).suggestion, null)
  assert.equal(h.calls.length, 1)
  assert.equal((await h.profile()).samples, 0)
})

test('private mode survives restart, global switches, exit and eviction without replaying history', async t => {
  const storage = files(t)
  let h = await fixture(t, storage)
  await h.learn(true)
  await h.api('state', { enabled: false })
  await h.api('privacy', { epoch: 'stale', privateSession: true, sessionId: 'a' }, 'a', 409)
  await h.api('privacy', { epoch: h.epoch, privateSession: 1, sessionId: 'a' }, 'a', 400)
  const active = await h.privacy(true)
  assert.equal(active.privateSession, true)
  assert.equal(active.privacyPersistent, true)
  await h.api('state', { enabled: true, predictOnOpen: true })
  await h.open()
  await h.send('PRIVATE_MARKER')
  assert.equal(h.calls.length, 0)
  assert.equal(h.reads.length, 0)
  assert.equal((await h.profile()).samples, 0)
  h.dispose()

  h = await fixture(t, storage)
  await h.api('state', { predictOnOpen: true })
  assert.equal((await h.open()).privateSession, true)
  await h.send('PRIVATE_LATER')
  assert.equal((await h.privacy(false)).privateSession, false)
  h.live(turn('PRIVATE_TAIL').slice(1))
  await h.open()
  await tick()
  assert.equal(h.calls.length, 0)
  await h.send('现在从头讨论？')
  assert.equal(h.calls.length, 1)
  assert.doesNotMatch(h.calls[0].input, /PRIVATE|ARCHIVE/)
  assert.equal((await h.profile()).samples, 1)
  for (let i = 0; i < 260; i++) h.live([{ type: 'turn/start' }], 'other' + i)
  await h.open()
  await tick()
  assert.equal(h.reads.length, 0)
  h.dispose()

  h = await fixture(t, storage)
  await h.api('state', { predictOnOpen: true })
  assert.equal((await h.open()).privateSession, false)
  await tick()
  assert.equal(h.reads.length, 0)
  await h.open('public')
  await tick()
  assert.deepEqual(h.reads, ['public'])
  assert.equal((await h.profile()).samples, 1, 'restored history never trains the profile')
})

for (const stage of ['history', 'prepare', 'stream']) {
  test('privacy cancels stale ' + stage + ' work and leaves other sessions available', async t => {
    const h = await fixture(t, {}, stage)
    await h.api('state', { predictOnOpen: true })
    await h.open()
    await tick()
    assert.equal(h.reads.length, 1)
    await h.privacy(true)
    if (stage === 'stream') assert.equal(h.calls[0].signal.aborted, true)
    h.release()
    await tick()
    assert.equal((await h.open()).suggestion, null)
    assert.equal(h.calls.length, stage === 'stream' ? 1 : 0)
    assert.equal((await h.api('stats')).totals.predictions, 0)
    await h.open('other')
    await tick()
    assert.ok((await h.open('other')).suggestion)
    assert.equal((await h.api('session-state')).privateSession, true)
  })
}

test('failed persistence blocks predictions until confirmed and corrupted privacy records fail closed', async t => {
  const storage = files(t)
  const pathToStore = storage.configFile + '.private-sessions.json'
  const h = await fixture(t, storage)
  await h.open()
  const originalRename = fs.renameSync
  let result
  try {
    fs.renameSync = (from, to) => {
      if (to === pathToStore) throw new Error('denied')
      originalRename(from, to)
    }
    result = await h.privacy(true, 'a', 503)
  } finally { fs.renameSync = originalRename }
  assert.equal(result.privateSession, true)
  assert.equal(result.privacyError, true)
  assert.equal(result.privacyPersistent, false)
  await h.send('PRIVATE_TEMP')
  assert.equal(h.calls.length, 0)
  assert.equal((await h.privacy(true)).privacyPersistent, true)
  await h.privacy(false)
  await h.send('正常工作')
  assert.equal(h.calls.length, 1)
  fs.writeFileSync(pathToStore, '{broken')
  await h.privacy(true, 'other', 503)
  assert.equal((await h.open()).suggestion, null)
  await h.send('PRIVATE_FAIL')
  assert.equal(h.calls.length, 1)
  h.dispose()
  const next = await fixture(t, storage)
  assert.equal((await next.open('unknown')).privacyError, true)
  await next.send('PRIVATE_FAIL', 'unknown')
  assert.equal(next.calls.length, 0)
  assert.equal(fs.readFileSync(pathToStore, 'utf8'), '{broken')
})

test('late exits cannot undo a newer private session lock', async t => {
  const h = await fixture(t)
  const oldest = await h.privacy(true)
  await h.privacy(false)
  const current = await h.privacy(true)
  assert.notEqual(oldest.privacyRevision, current.privacyRevision)
  await h.api('privacy', { sessionId: 'a', epoch: h.epoch, privateSession: false,
    privacyRevision: oldest.privacyRevision }, 'a', 409)
  assert.equal((await h.open()).privateSession, true)
  assert.ok(!(await h.api('status')).present.includes('a'))
})

test('lost Tab or Tab arriving after turn/start cannot teach the profile model phrasing', async t => {
  const h = await fixture(t)
  await h.open()
  await h.learn(true)
  await h.send('怎么分析？')
  const ready = await h.open()
  await h.api('shown', { sessionId: 'a', id: ready.suggestion.id, epoch: h.epoch })
  await h.send(ready.suggestion.text)
  await h.send(ready.suggestion.text + '再说说')
  assert.equal((await h.profile()).samples, 1)
  assert.equal((await h.profile()).byLength.short.resolved, 0)
  const next = await h.open()
  const events = turn(next.suggestion.text)
  h.live(events.slice(0, 1))
  assert.ok(!(await h.accept(next)).ignored)
  h.live(events.slice(1))
  assert.equal((await h.profile()).samples, 1)
  assert.equal((await h.profile()).byLength.short.effective, 1)
  assert.equal((await h.accept(next)).ignored, true)
})
