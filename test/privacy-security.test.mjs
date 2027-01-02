import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { redactSecrets, redactSecretsWithCount } from '../src/privacy.js'
import { buildPredictionInput } from '../src/prompt.js'
import {
  compactExchange,
  pickRecentExchanges,
  trimExchangesToBudget,
  STORED_EXCHANGE_CHARS,
  STORED_SESSION_CHARS,
} from '../src/provenance.js'
import { apply } from '../index.js'

const S = {
  sk: 's' + 'k-' + 'x1y2'.repeat(8),
  gh: 'gh' + 'p_' + 'Ab3'.repeat(10),
  aws: 'AK' + 'IA' + 'Q1'.repeat(8),
  jwt: 'ey' + 'J' + 'a'.repeat(12) + '.' + 'b'.repeat(12) + '.' + 'c'.repeat(12),
  pemBody: 'PRIVATE_KEY_BODY_' + 'm'.repeat(40),
  bearerVal: 'tk' + '_' + 't'.repeat(24),
  password: 'pw_' + 'p'.repeat(20),
  npm: 'npm_' + 'A1b2C3d4E5'.repeat(3),
  hf: 'hf_' + 'xYz9876543'.repeat(3),
  pgPass: 's3cr3tPgPass99',
  redisPass: 'myRedisSecret88',
}
S.pem = ['-----' + 'BEGIN ' + 'RSA PRIVATE KEY-----', S.pemBody, '-----' + 'END RSA PRIVATE KEY-----'].join('\n')

function makeHost(overrides = {}, extraCfg = {}) {
  const routes = new Map()
  const handlers = new Map()
  const calls = []
  const ctx = {
    webServer: { register({ path: p, handler }) { routes.set(p, handler); return () => routes.delete(p) } },
    logger: { info() {}, warn() {}, debug() {} },
    on(n, f) { handlers.set(n, f); return () => handlers.delete(n) },
    llm: overrides.llm || {},
  }
  const dispose = apply(ctx, { configFile: false, statsFile: false, ...extraCfg })
  async function call(route, { body, method = body !== undefined ? 'POST' : 'GET', headers = {} } = {}) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))])
    req.method = method
    req.url = route
    req.headers = { host: '127.0.0.1:1234', ...headers }
    const res = { code: 0, writeHead(c) { this.code = c }, end(text) { this.text = text } }
    await routes.get(route.split('?')[0])(req, res)
    return { code: res.code, json: res.text ? JSON.parse(res.text) : null }
  }
  return { routes, handlers, calls, dispose, call }
}

test('redactSecrets masks API keys, tokens, JWTs, bearer, PEM blocks and URI passwords but keeps ordinary text', () => {
  const text = [
    '请帮我排查这个配置：api_key = "' + S.sk + '"',
    'token: ' + S.gh,
    S.aws,
    S.jwt,
    S.pem,
    'Authorization: Bearer ' + S.bearerVal,
    'password: "' + S.password + '"',
    'npm_token=' + S.npm + ' hf=' + S.hf,
    'postgres://admin:' + S.pgPass + '@db.internal:5432/prod',
    'redis://:' + S.redisPass + '@127.0.0.1:6379/0',
    '普通链接 https://example.com/docs/api 不要动',
    '普通的 npm install 命令和短串 s' + 'k-abc 不要动',
  ].join('\n')
  const out = redactSecrets(text)
  for (const secret of [S.sk, S.gh, S.aws, S.jwt, S.pemBody, S.bearerVal, S.password, S.npm, S.hf, S.pgPass, S.redisPass]) {
    assert.ok(!out.includes(secret), 'secret leaked: ' + secret.slice(0, 8))
  }
  assert.ok(out.includes('Authorization: Bearer [REDACTED]'))
  assert.ok(out.includes('postgres://admin:[REDACTED]@db.internal:5432/prod'))
  assert.ok(out.includes('redis://:[REDACTED]@127.0.0.1:6379/0'))
  assert.ok(out.includes('普通链接 https://example.com/docs/api 不要动'))
  assert.ok(out.includes('普通的 npm install 命令和短串 s' + 'k-abc 不要动'))
})

test('buildPredictionInput redacts user, assistant and provenance segments by default', () => {
  const exchanges = [{
    user: '我的 key 是 ' + S.sk + '，别外泄',
    assistant: '好的，Bearer ' + S.bearerVal + ' 已收到',
    provenance: 'typed',
  }, {
    user: '再改一下 ' + S.aws,
    assistant: '收到',
    provenance: 'edited',
    provenanceDetail: { typedChars: 3, retainedChars: 2, segments: [{ source: 'predicted', text: S.aws }, { source: 'typed', text: '好的' }] },
  }]
  const opts = { contextTurns: 3, maxInputChars: 3600, memoryEnabled: true, memoryChars: 600, memoryRounds: 6 }
  const { input } = buildPredictionInput(exchanges, opts)
  assert.ok(!input.includes(S.sk), 'user secret leaked: ' + input)
  assert.ok(!input.includes(S.aws), 'segment secret leaked: ' + input)
  assert.ok(!input.includes(S.bearerVal))
  assert.ok(input.includes('我的 key 是 '))
  assert.ok(input.includes('好的'))
  const raw = buildPredictionInput(exchanges, { ...opts, redactSecrets: false })
  assert.ok(raw.input.includes(S.sk), 'redactSecrets=false preserves user text')
  assert.ok(!raw.input.includes('[REDACTED]'), 'redactSecrets=false disables masking')
})

test('stored exchanges are bounded per field and per session across long histories', () => {
  const huge = '长文本'.repeat(20000)
  const one = compactExchange({ user: huge, assistant: huge, provenance: 'typed', provenanceDetail: { segments: [{ source: 'typed', text: huge }] } })
  assert.ok(one.user.length <= STORED_EXCHANGE_CHARS + 1)
  assert.ok(one.assistant.length <= STORED_EXCHANGE_CHARS + 1)
  assert.ok(one.provenanceDetail.segments[0].text.length <= STORED_EXCHANGE_CHARS)

  const many = Array.from({ length: 40 }, () => ({ user: 'u'.repeat(30000), assistant: 'a'.repeat(30000), provenance: 'typed' })).map(ex => compactExchange(ex))
  const trimmed = trimExchangesToBudget(many)
  const totalChars = trimmed.reduce((s, ex) => s + ex.user.length + ex.assistant.length, 0)
  assert.ok(totalChars <= STORED_SESSION_CHARS)
  assert.equal(trimmed.at(-1).user, many.at(-1).user, 'keeps newest exchange')

  const events = []
  for (let i = 1; i <= 30; i += 1) {
    events.push({ type: 'turn/start', data: { turn: i } })
    events.push({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '问' + i + huge }] } })
    events.push({ type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '答' + i + huge }] } } })
    events.push({ type: 'turn/end', data: { reason: { kind: 'completed' } } })
  }
  const picked = pickRecentExchanges(events, 40)
  assert.ok(picked.length <= 40)
  assert.ok(picked.every(ex => ex.user.length <= STORED_EXCHANGE_CHARS + 1))
})

test('host keeps bounded exchanges and redacted prompt input for oversized turns', async t => {
  const big = '很长的回答正文'.repeat(6000)
  const prompts = []
  const host = makeHost({
    llm: {
      async prepareCall(config) {
        return { config, async *stream(options) {
          prompts.push(options.messages[0].content[0].text)
          yield { type: 'text-delta', text: '下一步继续' }
          yield { type: 'finish', reason: { kind: 'stop' } }
        } }
      },
    },
  }, { provider: 'fixture', model: 'fake', maxInputChars: 3600 })
  t.after(host.dispose)
  await host.call('/composer-autocomplete/state', { method: 'POST', body: { init: true, enabled: true } })
  const session = { id: 'mem-s1' }
  const emit = e => host.handlers.get('session/event')(session, e)
  for (let i = 1; i <= 45; i += 1) {
    emit({ type: 'turn/start', data: { turn: i } })
    emit({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '第' + i + '问 ' + big + ' ' + S.sk }] } })
    emit({ type: 'assistant/message', data: { message: { content: [{ type: 'text', text: big }] } } })
    emit({ type: 'turn/end', data: { turn: i, reason: { kind: 'completed' } } })
  }
  let last = null
  for (let attempt = 0; attempt < 100; attempt += 1) {
    last = (await host.call('/composer-autocomplete/suggestion?sessionId=mem-s1')).json
    if (last.status === 'ready' || last.status === 'error') break
    await new Promise(r => setTimeout(r, 10))
  }
  assert.equal(last?.status, 'ready', 'prediction succeeds on oversized history: ' + JSON.stringify(last))
  assert.ok(prompts.length >= 1)
  for (const p of prompts) {
    assert.ok(!p.includes(S.sk), 'secret leaked in prompt input')
    assert.ok(p.length <= 4000 + 600 + 200, 'prompt input bounded: ' + p.length)
  }
  const status = (await host.call('/composer-autocomplete/status')).json
  assert.ok(status.sessions[0].exchanges <= 40)
})

test('write routes reject cross-site origins and non-JSON content types; oversized bodies get 413', async t => {
  const host = makeHost()
  t.after(host.dispose)
  const p = '/composer-autocomplete/state'
  assert.equal((await host.call(p, { body: { enabled: true }, headers: { 'content-type': 'text/plain' } })).code, 415)
  assert.equal((await host.call(p, { body: { enabled: true }, headers: { origin: 'https://evil.example' } })).code, 403)
  assert.equal((await host.call(p, { body: { enabled: true }, headers: { 'sec-fetch-site': 'cross-site' } })).code, 403)
  assert.equal((await host.call(p, { body: 'x'.repeat(70000), headers: { 'content-type': 'application/json' } })).code, 413)
  assert.equal((await host.call(p, { body: { enabled: true }, headers: { 'content-type': 'application/json; charset=utf-8', origin: 'http://127.0.0.1:1234' } })).code, 200)
  assert.equal((await host.call(p, { body: { enabled: true }, headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', origin: 'http://localhost:1234' } })).code, 403)
  assert.equal((await host.call(p, { method: 'GET', headers: { origin: 'https://evil.example' } })).code, 405)
})

test('redaction survives a credential split across accepted and typed spans in recent and older turns', () => {
  const prefix = '请检查 password='
  const ex = { user: prefix + S.password, assistant: '收到', provenance: 'edited',
    provenanceDetail: { segments: [{ source: 'predicted', text: prefix }, { source: 'typed', text: S.password }] } }
  for (const list of [[ex], [ex, { user: '继续', assistant: '好' }]]) {
    const { input } = buildPredictionInput(list, { contextTurns: 1, maxInputChars: 3600, memoryEnabled: true, memoryChars: 600, memoryRounds: 6 })
    assert.ok(input.includes('[REDACTED]'))
    assert.ok(!input.includes(S.password))
  }
})

test('enabling redaction while preparing prevents old input from dispatching', async t => {
  let release, started, dispatched = 0
  const waiting = new Promise(resolve => { started = resolve })
  const gate = new Promise(resolve => { release = resolve })
  const host = makeHost({ llm: { async prepareCall(config) {
    started()
    await gate
    return { config, async *stream() { dispatched++ } }
  } } }, { provider: 'test', model: 'test', redactSecrets: false })
  t.after(host.dispose)
  const api = '/composer-autocomplete/'
  await host.call(api + 'state', { body: { enabled: true, predictOnOpen: false } })
  await host.call(api + 'suggestion?sessionId=a')
  const emit = (type, data) => host.handlers.get('session/event')({ id: 'a' }, { type, data })
  emit('turn/start')
  emit('user/message', { source: { kind: 'user' }, content: [{ type: 'text', text: S.sk }] })
  emit('assistant/message', { message: { content: [{ type: 'text', text: 'ok' }] } })
  emit('turn/end', { reason: { kind: 'completed' } })
  await waiting
  assert.equal((await host.call(api + 'config', { body: { redactSecrets: true } })).code, 200)
  release()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(dispatched, 0)
})

test('redactSecretsWithCount and buildPredictionInput return exact numeric hit counts', () => {
  assert.deepEqual(redactSecretsWithCount('普通文本 https://example.com'), { text: '普通文本 https://example.com', count: 0 })
  const mixed = 'key=' + S.sk + ' and Bearer ' + S.bearerVal + ' plus ' + S.aws
  const res = redactSecretsWithCount(mixed)
  assert.equal(res.count, 3)
  assert.ok(!res.text.includes(S.sk) && !res.text.includes(S.bearerVal) && !res.text.includes(S.aws))
  assert.equal(redactSecrets(mixed), res.text)

  const exchanges = [{
    user: '我的 key 是 ' + S.sk + '，还有 ' + S.gh,
    assistant: '收到 Bearer ' + S.bearerVal,
    provenance: 'typed',
  }]
  const opts = { contextTurns: 3, maxInputChars: 3600, memoryEnabled: true, memoryChars: 600, memoryRounds: 6 }
  const enabled = buildPredictionInput(exchanges, opts)
  assert.equal(enabled.redactions, 3)
  const disabled = buildPredictionInput(exchanges, { ...opts, redactSecrets: false })
  assert.equal(disabled.redactions, 0)
})

test('host /stats records redactions count for redacted turns', async t => {
  const host = makeHost({
    llm: {
      async prepareCall(config) {
        return { config, async *stream() {
          yield { type: 'text-delta', text: '下一步继续' }
          yield { type: 'finish', reason: { kind: 'stop' } }
        } }
      },
    },
  }, { provider: 'fixture', model: 'fake' })
  t.after(host.dispose)
  await host.call('/composer-autocomplete/state', { method: 'POST', body: { init: true, enabled: true } })
  const session = { id: 'redact-s1' }
  const emit = e => host.handlers.get('session/event')(session, e)
  emit({ type: 'turn/start', data: { turn: 1 } })
  emit({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '我的 key 是 ' + S.sk }] } })
  emit({ type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'Bearer ' + S.bearerVal }] } } })
  emit({ type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  let last = null
  for (let attempt = 0; attempt < 100; attempt += 1) {
    last = (await host.call('/composer-autocomplete/suggestion?sessionId=redact-s1')).json
    if (last.status === 'ready' || last.status === 'error') break
    await new Promise(r => setTimeout(r, 10))
  }
  assert.equal(last?.status, 'ready')
  const stats = (await host.call('/composer-autocomplete/stats')).json
  assert.equal(stats.today.redactions, 2)
  assert.equal(stats.totals.redactions, 2)
})

test('expanded redaction rules mask env vars, Stripe, Basic auth, Cookie, zh labels, short URI passwords and unclosed PEM', () => {
  const hex32 = 'a1b2c3d4'.repeat(4)
  const awsSec = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCY' + 'EXAMPLEKEY'
  const stripe = 's' + 'k_' + 'live_' + '51AbcDefGhIjKlMnOpQr'
  const basic = 'dXNlcjpwYXNzd29yZA=='
  const tokVal = 'tok_plain_1234567890'
  const zhPwd = 'mySecretPwd99'
  const shortPass = 'ab12'
  const pemTail = 'UNCLOSED_PEM_BODY_' + 'z'.repeat(30)
  const cookieVal = 'sess_cookie_987654321'
  const sample = [
    'OPENAI_API_KEY=' + hex32,
    'AWS_SECRET_ACCESS_KEY=' + awsSec,
    stripe,
    'Authorization: Basic ' + basic,
    'token: ' + tokVal,
    '密码：' + zhPwd,
    'postgres://u:' + shortPass + '@localhost/db',
    'Cookie: session_id=' + cookieVal + '; Path=/',
    '-----BEGIN OPENSSH PRIVATE KEY-----\n' + pemTail,
  ].join('\n')
  const out = redactSecrets(sample)
  for (const s of [hex32, awsSec, stripe, basic, tokVal, zhPwd, shortPass, cookieVal, pemTail]) {
    assert.ok(!out.includes(s), 'expected redacted: ' + s.slice(0, 10))
  }
  assert.ok(out.includes('postgres://u:[REDACTED]@localhost/db'))
})

test('redaction counts only exchanges inside the prompt window', () => {
  const exchanges = [
    { user: '很早的秘钥 ' + S.sk, assistant: 'ok', provenance: 'typed' },
    { user: '第二轮', assistant: 'ok', provenance: 'typed' },
    { user: '第三轮', assistant: 'ok', provenance: 'typed' },
    { user: '最新一轮', assistant: 'ok', provenance: 'typed' },
  ]
  const res = buildPredictionInput(exchanges, {
    contextTurns: 1, maxInputChars: 3600, memoryEnabled: true, memoryChars: 600, memoryRounds: 1,
  })
  assert.ok(!res.input.includes('[REDACTED]'))
  assert.equal(res.redactions, 0)
})

test('enabling redactSecrets clears ready suggestions and /status hides private sessions with nosniff header', async t => {
  const routes = new Map()
  const handlers = new Map()
  const ctx = {
    webServer: { register({ path: p, handler }) { routes.set(p, handler); return () => routes.delete(p) } },
    logger: { info() {}, warn() {}, debug() {} },
    on(n, f) { handlers.set(n, f); return () => handlers.delete(n) },
    llm: {
      async prepareCall(config) {
        return { config, async *stream() {
          yield { type: 'text-delta', text: '旧的未脱敏建议' }
          yield { type: 'finish', reason: { kind: 'stop' } }
        } }
      },
    },
  }
  const dispose = apply(ctx, { configFile: false, statsFile: false, provider: 'p', model: 'm', redactSecrets: false })
  t.after(dispose)
  async function call(route, body) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))])
    req.method = body === undefined ? 'GET' : 'POST'
    req.url = route
    req.headers = { host: '127.0.0.1:1234', ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }
    const res = { code: 0, headers: {}, writeHead(c, h) { this.code = c; this.headers = h || {} }, end(text) { this.text = text } }
    await routes.get(route.split('?')[0])(req, res)
    return { code: res.code, headers: res.headers, json: res.text ? JSON.parse(res.text) : null }
  }
  const state = (await call('/composer-autocomplete/state', { enabled: true, predictOnOpen: false })).json
  await call('/composer-autocomplete/suggestion?sessionId=pub')
  const emit = (sid, type, data) => handlers.get('session/event')({ id: sid }, { type, data })
  emit('pub', 'turn/start')
  emit('pub', 'user/message', { source: { kind: 'user' }, content: [{ type: 'text', text: '你好' }] })
  emit('pub', 'assistant/message', { message: { content: [{ type: 'text', text: '好的' }] } })
  emit('pub', 'turn/end', { reason: { kind: 'completed' } })
  let ready
  for (let i = 0; i < 50; i += 1) {
    ready = (await call('/composer-autocomplete/suggestion?sessionId=pub')).json
    if (ready.status === 'ready') break
    await new Promise(r => setTimeout(r, 10))
  }
  assert.equal(ready.status, 'ready')
  await call('/composer-autocomplete/config', { redactSecrets: true })
  const after = (await call('/composer-autocomplete/suggestion?sessionId=pub')).json
  assert.equal(after.suggestion, null)
  assert.equal(after.status, 'idle')

  await call('/composer-autocomplete/privacy', { sessionId: 'priv-hide', privateSession: true, epoch: state.settingsEpoch })
  const status = await call('/composer-autocomplete/status')
  assert.equal(status.headers['X-Content-Type-Options'], 'nosniff')
  assert.equal(status.json.sessions.some(s => s.sessionId === 'priv-hide'), false)
  const badSid = await call('/composer-autocomplete/suggestion?sessionId=a%00b')
  assert.equal(badSid.code, 400)
})

test('PGP blocks, ssh URI, quoted spaced/parenthesized secrets and Chinese passwords are masked without hitting code calls or advice text', () => {
  const pgpBody = 'PGP_SECRET_BODY_' + 'x'.repeat(24)
  const pgpClosed = '-----BEGIN PGP PRIVATE KEY BLOCK-----\n' + pgpBody + '\n-----END PGP PRIVATE KEY BLOCK-----'
  const pgpOpen = '-----BEGIN PGP PRIVATE KEY BLOCK-----\n' + pgpBody + '_OPEN'
  const sshPass = 'sshPass99'
  const quotedSpaced = 'correct horse battery staple'
  const quotedParen = 'correct horse (battery)'
  const zhSecret = '我的密码是甲乙丙丁'
  const sample = [
    pgpClosed,
    'ssh://alice:' + sshPass + '@git.example.com/repo.git',
    'api_key = "' + quotedSpaced + '"',
    'password = "' + quotedParen + '"',
    'token = "correct horse battery"',
    'secret = "long pass phrase"',
    '{"token": "correct horse battery"}',
    'api_key = "it\'s a long pass phrase"',
    'api_key = "say \\"hello\\" now"',
    "api_key = 'say \"hello\" and \\'world\\''",
    '密码：' + zhSecret,
    'const token = getSessionToken();',
    'const api_key = loadKey(env);',
    '密码：请使用强密码并妥善保管。',
  ].join('\n')
  const out = redactSecrets(sample)
  for (const s of [pgpBody, sshPass, quotedSpaced, quotedParen, zhSecret, 'correct horse battery', 'long pass phrase', "it's a long pass phrase", 'say \\"hello\\" now', "say \"hello\" and \\'world\\'"]) {
    assert.ok(!out.includes(s), 'expected redacted: ' + s)
  }
  assert.ok(out.includes('ssh://alice:[REDACTED]@git.example.com/repo.git'))
  assert.ok(out.includes('api_key = "[REDACTED]"'))
  assert.ok(out.includes('password = "[REDACTED]"'))
  assert.ok(out.includes('token = "[REDACTED]"'))
  assert.ok(out.includes('secret = "[REDACTED]"'))
  assert.ok(out.includes('{"token": "[REDACTED]"}'))
  assert.ok(out.includes("api_key = '[REDACTED]'"))
  assert.ok(out.includes('const token = getSessionToken();'))
  assert.ok(out.includes('const api_key = loadKey(env);'))
  assert.ok(out.includes('密码：请使用强密码并妥善保管。'))
  assert.ok(!redactSecrets(pgpOpen).includes(pgpBody + '_OPEN'))
})

test('redaction masks prefixed env token/secret/key names and URI passwords containing @', () => {
  const envValue = 'env_plain_value_123456'
  const atPass = 'p@ssword_987654'
  const sample = [
    'NPM_TOKEN=' + envValue,
    'JWT_SECRET=' + envValue,
    'WEBHOOK_SECRET=' + envValue,
    'SIGNING_KEY=' + envValue,
    'ENCRYPTION_KEY=' + envValue,
    'GITHUB_TOKEN="' + envValue + '"',
    'MY_SECRET_TOKEN: ' + envValue,
    'postgres://admin:' + atPass + '@db.internal:5432/prod',
  ].join('\n')
  const out = redactSecrets(sample)
  assert.ok(!out.includes(envValue), 'prefixed token/secret/key values must be masked')
  assert.ok(!out.includes(atPass), 'URI password containing @ must be masked')
  for (const key of ['NPM_TOKEN', 'JWT_SECRET', 'WEBHOOK_SECRET', 'SIGNING_KEY', 'ENCRYPTION_KEY']) {
    assert.ok(out.includes(key + '=[REDACTED]'), key + ' masked in place')
  }
  assert.ok(out.includes('GITHUB_TOKEN="[REDACTED]"'))
  assert.ok(out.includes('MY_SECRET_TOKEN: [REDACTED]'))
  assert.ok(out.includes('postgres://admin:[REDACTED]@db.internal:5432/prod'))
  assert.ok(!out.includes('[REDACTED][REDACTED]'))

  const benign = ['token: disabled', 'secret: required', 'token: shortval'].join('\n')
  assert.equal(redactSecrets(benign), benign, 'short bare token/secret values stay untouched')
  const uriNoise = 'http://localhost:8080,email=' + atPass + '@bar.com'
  assert.equal(redactSecrets(uriNoise), uriNoise, 'URI password matching stops at punctuation')
  const validUri = 'http://localhost:' + atPass + '@bar.com'
  assert.equal(redactSecrets(validUri), 'http://localhost:[REDACTED]@bar.com', 'real URI password still masked')
})

test('redaction masks multiple sensitive cookies per header and unquoted parenthesized credentials without breaking code calls', () => {
  const multiCookie = redactSecretsWithCount('Cookie: session=abc123456789; sid=xyz987654321; jwt=eyJhbGciOiJIUzI1NiJ9.short; Path=/')
  assert.equal(multiCookie.count, 3)
  assert.equal(multiCookie.text, 'Cookie: session=[REDACTED]; sid=[REDACTED]; jwt=[REDACTED]; Path=/')

  const setCookie = redactSecretsWithCount('Set-Cookie: session_id=abc123456789; auth_sid=xyz987654321')
  assert.equal(setCookie.count, 2)
  assert.equal(setCookie.text, 'Set-Cookie: session_id=[REDACTED]; auth_sid=[REDACTED]')

  for (const [input, expected] of [
    ['password=MyP@ss(2026)!', 'password=[REDACTED]'],
    ['API_KEY=secret(12345678)', 'API_KEY=[REDACTED]'],
    ['密码: MyP@ss(2026)!', '密码: [REDACTED]'],
    ['postgres://admin:p(ass)word@db.internal:5432/prod', 'postgres://admin:[REDACTED]@db.internal:5432/prod'],
  ]) {
    const res = redactSecretsWithCount(input)
    assert.equal(res.count, 1, 'expected 1 redaction for: ' + input)
    assert.equal(res.text, expected)
  }

  for (const code of ['const token = getSessionToken();', 'const api_key = loadKey(env);', 'const secret = (x) => x;']) {
    assert.equal(redactSecrets(code), code, 'code expression must stay untouched: ' + code)
  }
})
