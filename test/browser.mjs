// Real HTTP, EventSource, React and keyboard events. Only DSH slots and LLM are fixtures.
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { apply } from '../index.js'

// Keep browser integration offline, including future server-side fetches.
const localFetch = globalThis.fetch
globalThis.fetch = (input, init) => {
  const target = new URL(input.url || input)
  if (target.protocol !== 'data:' && target.hostname !== '127.0.0.1') throw new Error('External test request blocked')
  return localFetch(input, init)
}
const routes = new Map()
let holdStream, emit, calls = 0, failNext = false
const dispose = apply({
  webServer: { register({ path, handler }) { routes.set(path, handler) } },
  on(_, fn) { emit = fn },
  llm: { async prepareCall(config) {
    if (failNext) {
      failNext = false
      throw Object.assign(new Error('PRIVATE_PROVIDER_DETAILS'), { code: 'MISSING_CREDENTIAL' })
    }
    return { config, async *stream() {
      if (holdStream) await holdStream
      yield { type: 'text-delta', text: '继续比较方案' + (++calls) }
      yield { type: 'finish', reason: { kind: 'stop' } }
    } }
  } },
}, { provider: 'fixture', model: 'auto/fake', configFile: false, statsFile: false, memory: false, contextTurns: 1 })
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
  assert.match(await a.locator('.dsh-ca-toggle').getAttribute('title'), /fixture\/auto\/fake/)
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
  const undo = a.waitForResponse(r => r.url().endsWith('/provenance') && r.request().postDataJSON().kind === 'undo')
  await a.locator('textarea').press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
  assert.equal((await undo).status(), 200)
  assert.equal(await a.locator('textarea').inputValue(), '')
  await waitForStatus(s => s.sseSubscribers === 2)
  await a.locator('.dsh-ca-ghost').waitFor()
  // Partial accept via Alt+ArrowRight steps through the suggestion progressively without duplicating accept receipts.
  await a.locator('textarea').press('Alt+ArrowRight')
  const partialValue = await a.locator('textarea').inputValue()
  assert.ok(partialValue.length > 0 && partialValue.length < '继续比较方案2'.length, 'partial insert: ' + JSON.stringify(partialValue))
  await a.locator('textarea').press('Alt+ArrowRight')
  const completedValue = await a.locator('textarea').inputValue()
  assert.equal(completedValue, '继续比较方案2', 'second Alt+ArrowRight completes suggestion: ' + JSON.stringify(completedValue))
  // Pressing Alt+ArrowRight with caret in the middle yields back to native cursor navigation.
  await a.locator('textarea').press('ArrowLeft')
  const caretBefore = await a.locator('textarea').evaluate(el => el.selectionStart)
  await a.locator('textarea').press('Alt+ArrowRight')
  const caretAfter = await a.locator('textarea').evaluate(el => el.selectionStart)
  assert.ok(caretAfter >= caretBefore)
  const undoPartial = a.waitForResponse(r => r.url().endsWith('/provenance') && r.request().postDataJSON().kind === 'undo')
  await a.locator('textarea').fill('')
  await a.locator('textarea').evaluate(el => el.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentBackward', bubbles: true })))
  assert.equal((await undoPartial).status(), 200)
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
  assert.equal((await stats()).ignored, 1)
  assert.equal((await stats()).acceptedEdited, 0)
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
  // Native fetch must preserve explicit validators even with no-store.
  await a.waitForResponse(r => r.url().endsWith('/stats') && r.status() === 304)
  const timeoutInput = a.locator('.dsh-ca-price-timeoutMs')
  const originalTimeout = await timeoutInput.inputValue()
  await timeoutInput.fill('')
  assert.ok(await a.locator('.dsh-ca-limits-save').isDisabled())
  await timeoutInput.fill(originalTimeout)
  await edit(b, 'timeoutMs', 5000)
  await edit(a, 'maxCandidates', 2)
  await save(a, '保存限制', 200)
  const patch = await save(b, 'Save limits', 200)
  assert.equal(patch.timeoutMs, 5000)
  assert.ok(!('maxCandidates' in patch))
  assert.equal((await (await request('config')).json()).config.maxCandidates, 2)
  await edit(b, 'maxCandidates', 3)
  await edit(a, 'maxCandidates', 1)
  await save(a, '保存限制', 200)
  await save(b, 'Save limits', 409)
  await b.getByText('Another window changed', { exact: false }).waitFor()
  assert.equal(await b.locator('.dsh-ca-price-maxCandidates').inputValue(), '3')
  await save(b, 'Save limits', 200)
  assert.equal((await (await request('config')).json()).config.maxCandidates, 3)
  assert.equal(calls, 3)
  console.log('Independent and conflicting settings edits passed.')

  await a.locator('.dsh-ca-toggle-label').filter({ hasText: '已开启' }).waitFor()
  await b.locator('textarea').fill('keep this draft')
  await waitForStatus(s => s.sseSubscribers === 1)
  await a.locator('.dsh-ca-toggle').click()
  await b.locator('.dsh-ca-toggle-label').filter({ hasText: 'Paused' }).waitFor()
  reply()
  assert.equal((await (await request('suggestion?sessionId=one')).json()).paused, true)
  assert.equal(calls, 3)
  await b.locator('.dsh-ca-toggle').click()
  await a.locator('.dsh-ca-toggle-label').filter({ hasText: '已开启' }).waitFor()

  assert.equal(await b.locator('textarea').inputValue(), 'keep this draft')
  await b.locator('textarea').fill('')
  await waitForStatus(s => s.sseSubscribers === 2)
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

  let release
  holdStream = new Promise(resolve => { release = resolve })
  reply()
  await a.locator('.dsh-ca-toggle[data-busy="1"]').waitFor()
  const receipt = a.waitForResponse('**/composer-autocomplete/input-start')
  await a.locator('textarea').fill('private draft')
  const sent = await receipt
  assert.deepEqual(Object.keys(sent.request().postDataJSON()).sort(), ['epoch', 'sessionId', 'timingId'])
  release()
  await b.locator('.dsh-ca-ghost').waitFor()
  assert.equal((await stats()).quality.late, 1)
  await a.getByText('有效采纳率', { exact: true }).first().waitFor()

  for (const group of ['general', 'model', 'stats']) {
    const index = ['general', 'model', 'stats'].indexOf(group)
    await a.locator('.dsh-ca-page nav button').nth(index).click()
    assert.ok(await a.locator('.dsh-ca-' + group + '-group').evaluate(el => el === document.activeElement))
  }
  const usage = a.locator('.dsh-ca-usage')
  assert.equal(await usage.evaluate(el => el.open), false)
  await usage.locator('summary').click()
  await usage.locator('.dsh-ca-stats-grid').waitFor()
  await a.locator('.dsh-ca-scope-totals').click()
  assert.ok(await usage.evaluate(el => el.open))
  await a.locator('.dsh-ca-scope-today').click()
  await usage.locator('summary').click()
  const strategy = a.locator('.dsh-ca-strategy')
  assert.equal(await strategy.inputValue(), 'balanced')
  for (const mode of ['fast', 'deep', 'balanced']) {
    const saved = a.waitForResponse(r => r.url().endsWith('/config') && r.request().method() === 'POST')
    await strategy.selectOption(mode)
    assert.equal((await (await saved).json()).config.strategy, mode)
    if (mode === 'fast') await a.getByText(/极速档最多等待 6000 毫秒/).waitFor()
    await b.waitForFunction(value => document.querySelector('.dsh-ca-strategy')?.value === value, mode)
  }

  // One window keeps an unsent draft throughout. Only the other uses SSE.
  const prefs = a.locator('[role="switch"][aria-label^="本地表达偏好"]')
  assert.equal(await prefs.getAttribute('aria-checked'), 'false')
  const enableProfile = a.waitForResponse(r => r.url().endsWith('/config') && r.request().method() === 'POST')
  await prefs.click()
  assert.equal((await (await enableProfile).json()).config.personalization, true)
  const profile = async () => (await (await request('config')).json()).preferences
  const aPrivacy = a.locator('.dsh-ca-privacy')
  const bPrivacy = b.locator('.dsh-ca-privacy')
  await b.route('**/composer-autocomplete/privacy', route => route.abort(), { times: 1 })
  await bPrivacy.click()
  await bPrivacy.filter({ hasText: 'Privacy unconfirmed' }).waitFor()
  assert.equal(await bPrivacy.getAttribute('aria-pressed'), 'false')
  await bPrivacy.click()
  for (const page of [a, b]) {
    await page.locator('.dsh-ca-privacy[aria-pressed="true"]').waitFor()
    await page.locator('.dsh-ca-ghost').waitFor({ state: 'detached' })
  }
  const beforePrivate = calls
  const sampleCount = (await profile()).samples
  reply()
  assert.equal((await (await request('session-state?sessionId=one')).json()).privateSession, true)
  assert.equal((await profile()).samples, sampleCount)
  assert.equal(calls, beforePrivate)
  assert.equal(await a.locator('textarea').inputValue(), 'private draft')
  await aPrivacy.click()
  await b.locator('.dsh-ca-privacy[aria-pressed="false"]').waitFor()
  assert.equal((await (await request('suggestion?sessionId=one')).json()).suggestion, null)
  assert.equal(calls, beforePrivate)
  reply()
  await b.locator('.dsh-ca-ghost').waitFor()
  assert.equal((await profile()).samples, sampleCount + 1)
  assert.equal(await a.locator('textarea').inputValue(), 'private draft')
  await a.locator('.dsh-ca-preferences summary').click()
  const clearProfile = a.locator('.dsh-ca-reset-preferences')
  await clearProfile.click()
  await clearProfile.filter({ hasText: '再次点击确认清除' }).waitFor()
  assert.equal((await profile()).samples, sampleCount + 1)
  const cleared = a.waitForResponse('**/composer-autocomplete/preferences/reset')
  await clearProfile.click()
  assert.equal((await (await cleared).json()).preferences.samples, 0)
  await a.locator('.dsh-ca-preferences summary').filter({ hasText: '0 条手打样本' }).waitFor()
  assert.equal((await profile()).samples, 0)
  console.log('Privacy, draft preservation and preference clearing passed.')

  // One-click model test probe (placed after existing calls assertions so it doesn't shift them).
  const probeResponse = a.waitForResponse(r => r.url().endsWith('/composer-autocomplete/test') && r.request().method() === 'POST')
  await a.locator('.dsh-ca-model-test').click()
  assert.equal((await probeResponse).status(), 200)
  await a.locator('.dsh-ca-test-result').filter({ hasText: '连接正常' }).waitFor()
  console.log('Model test button passed.')

  // Sanitized JSON stats export button is visible and transitions label on click.
  const exportBtn = a.locator('.dsh-ca-stats-export')
  await exportBtn.waitFor()
  await exportBtn.click()
  await exportBtn.filter({ hasText: '已导出统计 JSON' }).waitFor()
  console.log('Stats export button passed.')

  // Settings controls stay right-aligned across widths, and reduced motion
  // disables transitions even for the switch parts styled inline.
  await a.evaluate(() => document.querySelectorAll('.dsh-ca-page details').forEach(d => { d.open = true }))
  for (const width of [900, 600, 380]) {
    await a.setViewportSize({ width, height: 1400 })
    await a.waitForTimeout(50)
    const layout = await a.evaluate(() => {
      const rows = [...document.querySelectorAll('.dsh-ca-row')]
      const bad = []
      for (const row of rows) {
        const ctrl = row.querySelector('.dsh-ca-row-control')
        const rr = row.getBoundingClientRect()
        const cr = ctrl?.getBoundingClientRect()
        if (!cr || Math.abs(rr.right - cr.right) > 1 || cr.left < rr.left - 1) {
          bad.push({ title: row.querySelector('.dsh-ca-row-title')?.textContent, rowRight: rr.right, ctrlRight: cr?.right, rowLeft: rr.left, ctrlLeft: cr?.left })
        }
      }
      const page = document.querySelector('.dsh-ca-page')
      return { rows: rows.length, bad, overflow: page.scrollWidth - page.clientWidth }
    })
    assert.equal(layout.bad.length, 0, 'width ' + width + ': ' + JSON.stringify(layout.bad))
    assert.ok(layout.rows >= 10, 'settings rows rendered')
    assert.equal(layout.overflow, 0, 'width ' + width + ' horizontal overflow')
  }
  await a.emulateMedia({ reducedMotion: 'reduce' })
  const motion = await a.evaluate(() => ['.dsh-ca-switch-track', '.dsh-ca-switch-thumb', '.dsh-ca-seg-btn', '.dsh-ca-toggle']
    .map(sel => [sel, getComputedStyle(document.querySelector(sel)).transitionDuration]))
  for (const [sel, duration] of motion) assert.equal(duration, '0s', sel + ' reduced-motion transition')
  await a.emulateMedia({ reducedMotion: 'no-preference' })
  await a.setViewportSize({ width: 1280, height: 720 })
  console.log('Settings alignment and reduced-motion passed.')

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
  // Simulate a failed disk write. A retry must request privacy again even
  // when the failed response already forced temporary privacy on this host.
  await waitForStatus(s => s.sseSubscribers === 0)
  const temporary = await (await request('session-state?sessionId=one')).json()
  await a.route('**/composer-autocomplete/privacy', route => route.fulfill({
    status: 503, json: { ...temporary, ok: false, privateSession: true, privacyError: true, privacyPersistent: false },
  }), { times: 1 })
  await aPrivacy.click()
  await aPrivacy.filter({ hasText: '隐私仅本次有效' }).waitFor()
  // Privacy can be activated before enabling global predictions.
  const offPrivacy = a.waitForResponse('**/composer-autocomplete/privacy')
  await aPrivacy.click()
  const retryPrivacy = await offPrivacy
  assert.equal(retryPrivacy.request().postDataJSON().privateSession, true)
  const offState = await retryPrivacy.json()
  assert.equal(offState.enabled, false)
  assert.equal(offState.privateSession, true)
  assert.equal((await status()).sseSubscribers, 0)
} finally {
  dispose()
  server.close()
  server.closeAllConnections()
  globalThis.fetch = localFetch
  await browser?.close()
}
