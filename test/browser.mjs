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
        const props = { sessionId: 'one', inputActions: { setDraft(text) { document.querySelector('textarea').value = text } } }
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
    await page.waitForFunction(async () => (await (await fetch('/composer-autocomplete/status')).json()).sseSubscribers >= 1)
    return page
  }
  const a = await mount()
  const b = await mount()
  await b.waitForFunction(async () => (await (await fetch('/composer-autocomplete/status')).json()).sseSubscribers === 2)
  assert.equal((await status()).memory, false)
  assert.equal((await status()).contextTurns, 1)
  for (const event of [
    { type: 'turn/start' },
    { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '比较方案' }] } },
    { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '两个方案' }] } } },
    { type: 'turn/end', data: { reason: { kind: 'completed' } } },
  ]) emit({ id: 'one' }, event)
  for (const page of [a,b]) await page.locator('.dsh-ca-ghost').filter({ hasText: '继续比较方案1' }).waitFor()
  // Change configuration from outside the two active composers.
  const changed = await fetch(url + '/composer-autocomplete/config', {
    method: 'POST', body: JSON.stringify({ model: 'second' }),
  })
  assert.equal((await changed.json()).persisted, false)
  for (const page of [a,b]) await page.locator('.dsh-ca-ghost').filter({ hasText: '继续比较方案2' }).waitFor()
  await a.locator('textarea').press('Tab')
  assert.equal(await a.locator('textarea').inputValue(), '继续比较方案2')
  await b.locator('textarea').press('Escape')
  for (const page of [a,b]) await page.locator('.dsh-ca-ghost').waitFor({ state: 'detached' })
  assert.equal(calls, 2)
  // A lost disable request must be retried even after the stream closes.
  await a.route('**/composer-autocomplete/state', route => route.abort(), { times: 1 })
  await a.locator('.dsh-ca-toggle').click()
  await a.waitForFunction(async () => !(await (await fetch('/composer-autocomplete/status')).json()).enabled)
  assert.equal((await status()).sessions.some(s => s.exchanges), false)
} finally {
  await browser?.close()
  dispose()
  server.close()
}
