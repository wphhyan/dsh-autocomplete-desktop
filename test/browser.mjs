// Real HTTP, EventSource, React and keyboard events. Only DSH slots and LLM are fixtures.
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { apply } from '../index.js'

const routes = new Map()
let emit, calls = 0, failNext = false
const dispose = apply({
  webServer: { register({ path, handler }) { routes.set(path, handler) } },
  on(_, fn) { emit = fn },
  llm: { async prepareCall(config) {
    if (failNext) {
      failNext = false
      throw Object.assign(new Error('PRIVATE_PROVIDER_DETAILS'), { code: 'MISSING_CREDENTIAL' })
    }
    return { config, async *stream() {
      yield { type: 'text-delta', text: '继续比较方案' + (++calls) }
      yield { type: 'finish', reason: { kind: 'stop' } }
    } }
  } },
}, { provider: 'fixture', model: 'fake', configFile: false, statsFile: false, memory: false, contextTurns: 1 })
const server = createServer((req, res) => {
  const handler = routes.get(req.url.split('?')[0])
  if (handler) return handler(req, res)
  res.setHeader('Content-Type', 'text/html')
  res.end('<div id="toggle"></div><div><textarea></textarea><div id="ghost"></div></div><div id="settings"></div>')
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port
// Bound HTTP waits independently of Playwright's DOM timeout.
const request = (path, options = {}) => fetch(url + '/composer-autocomplete/' + path, {
  ...options,
  ...(options.method && options.method !== 'GET'
    ? { headers: { 'content-type': 'application/json', ...options.headers } } : {}),
  signal: options.signal || AbortSignal.timeout(12000),
})
const status = async () => (await request('status')).json()
async function waitForStatus(predicate, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs
  let snapshot
  do {
    snapshot = await status()
    if (predicate(snapshot)) return snapshot
    await new Promise(resolve => setTimeout(resolve, 100))
  } while (Date.now() < deadline)
  assert.fail(JSON.stringify(snapshot))
}
let browser
try {
  for (const [body, code, error] of [['{private', 400, 'INVALID_JSON'], ['x'.repeat(65537), 413, 'BODY_TOO_LARGE']]) {
    const response = await request('config', { method: 'POST', body })
    assert.equal(response.status, code)
    assert.deepEqual(await response.json(), { ok: false, error })
  }
  const plainResponse = await request('config', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' })
  assert.equal(plainResponse.status, 415)
  const originResponse = await request('config', { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{}' })
  assert.equal(originResponse.status, 403)
  console.log('Invalid JSON, content-type, origin and size limit checked. Launching Chrome.')
  browser = await chromium.launch({ channel: 'chrome' })
  const context = await browser.newContext()
  async function mount(language) {
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    page.on('pageerror', console.error)
    await page.goto(url)
    await page.addScriptTag({ path: 'node_modules/react/umd/react.production.min.js' })
    await page.addScriptTag({ path: 'node_modules/react-dom/umd/react-dom.production.min.js' })
    await page.evaluate(language => {
      localStorage.setItem('dsh-composer-autocomplete:enabled', '1')
      const messages = {}
      window.__ModuleLoader__ = { load(def) {
        const roots = { 'conversation.input.left': 'toggle', 'conversation.input.placeholder': 'ghost', 'settings.section': 'settings' }
        const editor = document.querySelector('textarea')
        const props = {
          sessionId: 'one',
          useInput(selector) {
            return React.useSyncExternalStore(fn => {
              editor.addEventListener('input', fn)
              return () => editor.removeEventListener('input', fn)
            }, () => selector({ draft: editor.value, phase: 'plain', attachmentIds: [] }))
          },
          inputActions: {
            captureInsertion: () => ({ value: editor.value }),
            insertText(text, span) {
              if (editor.value !== span.value) return false
              return document.execCommand('insertText', false, text)
            },
            setDraft() { throw new Error('Unexpected replacement') },
          },
        }
        def.factory(() => React).apply({
          effect: fn => fn(),
          locale: {
            register(_, lang, dict) { if (language === lang) Object.assign(messages, dict) },
            bind: () => key => messages[key] ?? key,
          },
          slots: {
            inject: (_, fn) => fn(),
            register({ name }, Component) {
              if (!roots[name]) return () => {}
              const root = ReactDOM.createRoot(document.getElementById(roots[name]))
              root.render(React.createElement(Component, props))
              return () => root.unmount()
            },
          },
        })
      } }
    }, language)
    await page.addScriptTag({ path: 'client.js' })
    await waitForStatus(s => s.sseSubscribers >= 1)
    return page
  }
  const setOpen = async predictOnOpen => {
    const res = await request('state', { method: 'POST', body: JSON.stringify({ enabled: true, predictOnOpen }) })
    assert.equal((await res.json()).predictOnOpen, predictOnOpen)
  }
  await setOpen(false)
  const turn = [
    { type: 'turn/start' },
    { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '比较方案' }] } },
    { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '两个方案' }] } } },
    { type: 'turn/end', data: { reason: { kind: 'completed' } } },
  ]
  const reply = () => turn.forEach(event => emit({ id: 'one' }, event))
  reply()
  assert.equal(calls, 0)
  const a = await mount('zh')
  const b = await mount('en')
  await waitForStatus(s => s.sseSubscribers === 2)
  assert.equal((await status()).memory, false)
  assert.equal((await status()).contextTurns, 1)
  for (const page of [a,b]) await page.locator('.dsh-ca-ghost').filter({ hasText: '继续比较方案1' }).waitFor()
  assert.equal(calls, 1)
  assert.match(await a.locator('.dsh-ca-toggle').getAttribute('title'), /fixture\/fake/)
  const stats = async () => (await (await request('stats')).json()).today
  await a.waitForFunction(async () => (await (await fetch('/composer-autocomplete/stats')).json()).today.shown === 1)
  assert.equal((await stats()).shown, 1)
  await setOpen(true)
  // Change configuration from outside the two active composers.
  const changed = await request('config', {
    method: 'POST', body: JSON.stringify({ model: 'second' }),
  })
  assert.equal((await changed.json()).persisted, false)
  for (const page of [a,b]) await page.locator('.dsh-ca-ghost').filter({ hasText: '继续比较方案2' }).waitFor()
  await a.locator('textarea').focus()
  await a.locator('textarea').dispatchEvent('keydown', { key: 'Tab', isComposing: true })
  assert.equal(await a.locator('textarea').inputValue(), '')
  await a.locator('textarea').press('Tab')
  assert.equal(await a.locator('textarea').inputValue(), '继续比较方案2')
  await waitForStatus(s => s.sseSubscribers === 1)
  await a.locator('textarea').press('Control+z')
  assert.equal(await a.locator('textarea').inputValue(), '')
  await waitForStatus(s => s.sseSubscribers === 2)
  await a.locator('.dsh-ca-ghost').waitFor()
  assert.equal((await stats()).tabs, 1)
  assert.equal((await stats()).shown, 2)
  await b.locator('textarea').press('Escape')
  for (const page of [a,b]) await page.locator('.dsh-ca-ghost').waitFor({ state: 'detached' })
  assert.equal(calls, 2)
  console.log('First turn, undo, and two-window dismissal passed.')

  // A duplicate of an earlier error dismissal must not remove the next suggestion.
  failNext = true
  reply()
  for (const [page, label] of [[a, '模型认证失败'], [b, 'Model authentication failed']]) {
    const issue = page.locator('.dsh-ca-issue').filter({ hasText: label })
    await issue.waitFor()
    assert.match(await issue.getAttribute('title'), /fixture\/second/)
    assert.ok(!(await page.content()).includes('PRIVATE_PROVIDER_DETAILS'))
  }
  const failure = (await status()).sessions[0]
  assert.equal(failure.error, 'AUTH_FAILED')
  const dismissed = a.waitForResponse('**/composer-autocomplete/dismiss')
  await a.locator('textarea').press('Escape')
  const previous = await dismissed
  const body = previous.request().postDataJSON()
  assert.equal(body.errorId, failure.errorId)
  assert.equal(previous.status(), 200)
  await waitForStatus(s => s.sessions[0].status === 'idle')
  for (const page of [a,b]) await page.locator('.dsh-ca-issue').waitFor({ state: 'detached' })
  reply()
  for (const page of [a,b]) await page.locator('.dsh-ca-ghost').filter({ hasText: '继续比较方案3' }).waitFor()
  const late = await request('dismiss', { method: 'POST', body: JSON.stringify(body) })
  assert.equal((await late.json()).ignored, true)
  assert.equal((await status()).sessions[0].hasSuggestion, true)
  assert.equal((await stats()).ignored, 0)
  console.log('Localized errors and stale dismissal passed.')

  // Two mounted forms share a Host. An unrelated edit must preserve a limit,
  // and a conflicting draft needs an explicit second save.
  const edit = (page, field, value) => page.locator('.dsh-ca-price-' + field).fill(String(value))
  const save = async (page, name, status) => {
    const response = page.waitForResponse(r => r.url().endsWith('/config') && r.request().method() === 'POST')
    await page.getByRole('button', { name, exact: true }).click()
    const r = await response
    assert.equal(r.status(), status)
    return r.request().postDataJSON()
  }
  await edit(b, 'timeoutMs', 5000)
  await edit(a, 'dailyCalls', 20)
  await save(a, '保存限制', 200)
  const patch = await save(b, 'Save limits', 200)
  assert.equal(patch.timeoutMs, 5000)
  assert.ok(!('dailyCalls' in patch))
  assert.equal((await (await request('config')).json()).config.dailyCalls, 20)
  await edit(b, 'dailyCalls', 40)
  await edit(a, 'dailyCalls', 10)
  await save(a, '保存限制', 200)
  await save(b, 'Save limits', 409)
  await b.getByText('Another window changed', { exact: false }).waitFor()
  assert.equal(await b.locator('.dsh-ca-price-dailyCalls').inputValue(), '40')
  await save(b, 'Save limits', 200)
  assert.equal((await (await request('config')).json()).config.dailyCalls, 40)
  assert.equal(calls, 3)
  console.log('Independent and conflicting settings edits passed.')

  await a.locator('.dsh-ca-toggle-label').filter({ hasText: '已开启' }).waitFor()
  await a.locator('.dsh-ca-toggle').click()
  await b.locator('.dsh-ca-toggle-label').filter({ hasText: 'Paused' }).waitFor()
  reply()
  assert.equal((await (await request('suggestion?sessionId=one')).json()).paused, true)
  assert.equal(calls, 3)
  await b.locator('.dsh-ca-toggle').click()
  await a.locator('.dsh-ca-toggle-label').filter({ hasText: '已开启' }).waitFor()

  // A failed SSE connection falls back to polling, then reconnects by backoff.
  const beforeStreams = (await status()).sseSubscribers
  await a.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await waitForStatus(s => s.sseSubscribers < beforeStreams)
  let blocked = true
  await a.route('**/composer-autocomplete/events*', route => (blocked ? route.abort() : route.continue()))
  await a.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await a.waitForTimeout(500)
  assert.ok(blocked)
  const droppedCount = (await status()).sseSubscribers
  blocked = false
  await waitForStatus(s => s.sseSubscribers >= beforeStreams, 20000)
  await a.unroute('**/composer-autocomplete/events*')
  await a.evaluate(() => { delete document.hidden })

  // A lost disable request must be retried after an unrelated preference succeeds.
  let attempts = 0
  await a.route('**/composer-autocomplete/state', route => {
    if (route.request().postDataJSON().enabled !== false) return route.continue()
    attempts++
    return attempts === 1 ? route.abort() : route.continue()
  })
  await a.evaluate(() => {
    document.querySelector('[role="switch"][aria-label^="启用自动补全"]').click()
    document.querySelector('[role="switch"][aria-label^="短记忆"]').click()
  })
  const disabled = await waitForStatus(s => s.enabled === false && s.memory === true)
  assert.equal(attempts, 2)
  assert.equal(disabled.sessions.some(s => s.exchanges), false)
} finally {
  dispose()
  server.close()
  server.closeAllConnections()
  await browser?.close()
}
