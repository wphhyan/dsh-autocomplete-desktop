// Real HTTP, EventSource, React and keyboard events. Only DSH slots and LLM are fixtures.
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { apply } from '../index.js'

const routes = new Map()
let emit, calls = 0
const dispose = apply({
  webServer: { register({ path, handler }) { routes.set(path, handler) } },
  on(_, fn) { emit = fn },
  llm: { async prepareCall(config) {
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
  res.end('<div id="toggle"></div><div><textarea></textarea><div id="ghost"></div></div>')
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port
const status = async () => (await fetch(url + '/composer-autocomplete/status')).json()
async function waitForStatus(predicate) {
  const deadline = Date.now() + 12000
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
  browser = await chromium.launch({ channel: 'chrome' })
  const context = await browser.newContext()
  async function mount() {
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    page.on('pageerror', console.error)
    await page.goto(url)
    await page.addScriptTag({ path: 'node_modules/react/umd/react.production.min.js' })
    await page.addScriptTag({ path: 'node_modules/react-dom/umd/react-dom.production.min.js' })
    await page.evaluate(() => {
      localStorage.setItem('dsh-composer-autocomplete:enabled', '1')
      window.__ModuleLoader__ = { load(def) {
        const roots = { 'conversation.input.left': 'toggle', 'conversation.input.placeholder': 'ghost' }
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
          locale: { register() {}, bind: () => key => key },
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
    })
    await page.addScriptTag({ path: 'client.js' })
    await waitForStatus(s => s.sseSubscribers >= 1)
    return page
  }
  const setOpen = predictOnOpen => fetch(url + '/composer-autocomplete/state', {
    method: 'POST', body: JSON.stringify({ enabled: true, predictOnOpen }),
  })
  await setOpen(false)
  for (const event of [
    { type: 'turn/start' },
    { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '比较方案' }] } },
    { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '两个方案' }] } } },
    { type: 'turn/end', data: { reason: { kind: 'completed' } } },
  ]) emit({ id: 'one' }, event)
  assert.equal(calls, 0)
  const a = await mount()
  const b = await mount()
  await waitForStatus(s => s.sseSubscribers === 2)
  assert.equal((await status()).memory, false)
  assert.equal((await status()).contextTurns, 1)
  for (const page of [a,b]) await page.locator('.dsh-ca-ghost').filter({ hasText: '继续比较方案1' }).waitFor()
  assert.equal(calls, 1)
  const stats = async () => (await (await fetch(url + '/composer-autocomplete/stats')).json()).today
  await a.waitForFunction(async () => (await (await fetch('/composer-autocomplete/stats')).json()).today.shown === 1)
  assert.equal((await stats()).shown, 1)
  await setOpen(true)
  // Change configuration from outside the two active composers.
  const changed = await fetch(url + '/composer-autocomplete/config', {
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
  // A lost disable request must be retried even after the stream closes.
  let attempts = 0
  await a.route('**/composer-autocomplete/state', route => {
    attempts++
    return attempts === 1 ? route.abort() : route.continue()
  })
  await a.locator('.dsh-ca-toggle').click()
  const disabled = await waitForStatus(s => s.enabled === false)
  assert.equal(attempts, 2)
  assert.equal(disabled.sessions.some(s => s.exchanges), false)
} finally {
  await browser?.close()
  dispose()
  server.close()
}
