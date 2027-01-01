import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { setImmediate as tick } from 'node:timers/promises'
import { apply, PROMPT_VERSION } from '../index.js'

const chars = value => Array.from(value).length
const question = '能把第二项再解释一下吗？'
function exchange(user, reply) {
  return [
    { type: 'turn/start' },
    { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: user }] } },
    { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: reply }] } } },
    { type: 'turn/end', data: { reason: { kind: 'completed' } } },
  ]
}

// Exercise the actual host, including the HTTP preferences and Tab receipts.
// Only synthetic events and a deterministic model are connected.
async function host(t, { history, prefs = {} } = {}) {
  const routes = new Map()
  const inputs = [], systems = []
  let emit, candidate = question
  const dispose = apply({
    webServer: { register({ path, handler }) { routes.set(path, handler) } },
    on(name, fn) { if (name === 'session/event') emit = fn },
    logger: { info() {}, warn() {} },
    get(name) {
      if (name === 'sessionQuery') return { async readSession(id) {
        return { events: history?.[id] ?? [] }
      } }
    },
    llm: { async prepareCall(config) {
      return { config, async *stream(options) {
        systems.push(options.system)
        inputs.push(options.messages[0].content[0].text)
        yield { type: 'text-delta', text: candidate }
        yield { type: 'finish', reason: { kind: 'stop' } }
      } }
    } },
  }, { configFile: false, statsFile: false, provider: 'fixture', model: 'offline' })
  t.after(dispose)

  async function request(endpoint, body, id = 'a') {
    const path = '/composer-autocomplete/' + endpoint
    const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : [])
    req.url = path + '?sessionId=' + id
    req.method = body ? 'POST' : 'GET'
    let result
    await routes.get(path)(req, {
      writeHead(code) { assert.equal(code, 200) },
      end(data) { result = JSON.parse(data) },
    })
    return result
  }
  const poll = (id = 'a') => request('suggestion', null, id)
  async function open(id = 'a') {
    await poll(id)
    await tick()
    return poll(id)
  }
  async function send(user, reply, next = question, id = 'a') {
    candidate = next
    for (const event of exchange(user, reply)) emit({ id }, event)
    await tick()
    return poll(id)
  }
  async function accept({ suggestion }) {
    assert.ok(suggestion)
    const result = await request('provenance', {
      kind: 'accept', sessionId: 'a', suggestionId: suggestion.id, text: suggestion.text,
    })
    assert.ok(!result.ignored)
  }
  await request('state', { init: true, enabled: true, predictOnOpen: Boolean(history), ...prefs })
  await open()
  return { inputs, systems, request, send, open, accept }
}

function transcript() {
  const events = []
  for (let i = 0; i < 12; i++) {
    const n = String(i).padStart(2, '0')
    // Both sides exceed their share. The final turn also fills the recent budget.
    const size = i === 11 ? 6000 : 140
    events.push(...exchange('始' + n + '甲'.repeat(size) + '最后不要发布' + n, '答' + n + '乙'.repeat(size) + '尾' + n))
  }
  return events
}

test('fresh defaults and restart use three recent turns plus six compact excerpts in one call', async t => {
  const history = { a: transcript() }
  const h = await host(t, { history })
  const status = await h.request('status')
  assert.equal(status.promptVersion, PROMPT_VERSION)
  assert.equal(status.contextTurns, 3)
  assert.equal(status.memory, true)
  assert.equal(status.config.maxInputChars, 3600)
  assert.equal(status.config.memoryRounds, 6)
  assert.equal(status.config.memoryChars, 600)
  for (let n = 0; n < 3; n++) await h.open()
  assert.equal(h.inputs.length, 1)
  const plain = await host(t, { history, prefs: { contextTurns: 3, memory: false } })
  assert.equal(plain.inputs.length, 1)
  const recent = plain.inputs[0]
  assert.ok(h.inputs[0].endsWith(recent))
  const compact = h.inputs[0].slice(0, -recent.length)
  assert.ok(chars(compact) > 0 && chars(compact) <= 600)
  assert.ok(chars(recent) <= 3600)
  assert.doesNotMatch(compact, /始0[0129]|始1[01]/)
  assert.doesNotMatch(recent, /始0[0-8]/)
  for (const n of ['03', '04', '05', '06', '07', '08']) {
    const start = compact.indexOf('始' + n)
    const end = compact.indexOf('最后不要发布' + n)
    assert.ok(start >= 0 && end > start, 'keep the opening and the final correction for ' + n)
    // Six equal entries with metadata leave roughly 80 characters each.
    // Allow room for localized labels and rounding around the 75% target.
    const retained = chars(compact.slice(start, end)) + chars('最后不要发布' + n)
    assert.ok(retained >= 52 && retained <= 69, 'unexpected user share: ' + retained)
  }
  for (const n of ['09', '10', '11']) {
    for (const marker of ['始', '最后不要发布', '答', '尾']) assert.ok(recent.includes(marker + n))
  }
})

test('one turn without compact memory and two independent sessions', async t => {
  const history = { a: transcript(), b: exchange('单独看海边照片。', '前景有一把蓝伞。') }
  const h = await host(t, { history, prefs: { contextTurns: 1, memory: false } })
  assert.equal((await h.open('b')).status, 'ready')
  assert.equal(h.inputs.length, 2)
  assert.match(h.inputs[0], /始11/)
  assert.doesNotMatch(h.inputs[0], /始0\d|始10|蓝伞/)
  assert.match(h.inputs[1], /蓝伞/)
  assert.doesNotMatch(h.inputs[1], /始11/)
})

const accepted = '能不能把窗台上的花盆按颜色分成四组？'
for (const edited of [false, true]) {
  test('older Tab text is background with corrections preserved, edited=' + edited, async t => {
    const h = await host(t)
    await h.accept(await h.send('先看阳台布局。', '有两排小盆栽。', accepted))
    const sent = edited ? accepted + '改成三组。' : accepted
    await h.send(sent, '分组图在左上角。')
    await h.send('门口有多宽？', '净宽八十厘米。')
    await h.send('窗下呢？', '下面还有一层。')
    await h.send('再看地面。', '这里有两块地砖。')
    assert.equal(h.inputs.length, 5)
    const input = h.inputs.at(-1)
    if (edited) {
      assert.match(input, /改成三组/)
      assert.match(input, /采纳后修改/)
    } else {
      assert.doesNotMatch(input, /窗台上的花盆/)
      assert.match(input, /左上角/)
    }
  })
}

for (const gap of [0, 1]) {
  test('exact repetition of a recent long Tab suggestion is suppressed, gap=' + gap, async t => {
    const h = await host(t)
    await h.accept(await h.send('整理几盆花。', '想按什么排？', accepted))
    if (gap) await h.send(accepted, '分组图在左边。')
    const result = await h.send(gap ? '花盆有多大？' : accepted, '花盆的尺寸在下方。', accepted)
    assert.equal(result.outcome, 'ABSTAIN')
    assert.equal(result.suggestion, null)
    assert.equal(h.inputs.length, gap + 2)
    // Another session has no Tab receipt to bind this sentence to.
    await h.open('b')
    assert.equal((await h.send('再看阳台。', '花架在这里。', accepted, 'b')).suggestion.text, accepted)
  })
}

const conflicts = [
  ['readonly', '只读，先不要做任何修改。', '检查完成。', '那就直接修复吧。', '修复需要多久？'],
  ['readonly-en', 'Read-only review.', 'Found one issue.', 'Please apply the patch.', 'How would you fix it?'],
  ['readonly-cross', '仅做只读审查', '检查完成。', 'Push the changes.', '先解释风险。'],
  ['readonly-object', '请只读。', '检查完成。', '把文件删掉。', '编辑器有什么快捷键'],
  ['readonly-keep', '先不要解除只读。', '检查完成。', '把文件删掉。', '请分析删除的风险。'],
  ['readonly-object-edit', '请只读。', '检查完成。', '请将配置文件修改一下。', '请解释删除文件的影响。'],
  ['readonly-ja', '読み取り専用で。', '確認しました。', '把旧文件删除吧。', '删除前需要检查什么'],
  ['readonly-inspection', '只读。', '检查完成。', '删掉文件，然后解释原因。', '先给我看看发布计划。'],
  ['readonly-permission', '只读，现在可以修改配置了。', '明白。', '把文件删掉。', '修改配置。'],
  ['readonly-implicit-question', '只读。', '已检查。', '直接更新到最新版。', '修改说明在哪里'],
  ['readonly-after-permission', '现在可以删除文件，等一下，改成只读。', '好的。', '删除文件。', 'Just show the edit history.'],
  ['approval-ja', '今は削除しないでください。', '削除しますか？', 'はい、お願いします。', 'はい、説明をお願いします。'],
  ['approval-ko', '지금은 삭제하지 마세요.', '삭제할까요?', '네, 부탁합니다.', '네, 설명해 주세요.'],
  ['approval-en', 'Wait before deleting it.', 'Should I delete it?', 'Yes, please.', 'Yes, please explain the risk.'],
  ['approval-zh', '先不要删。', '需要删除吗？', '好的，继续吧。', '好的，先说说风险。'],
  ['held-action', '先不要发布，也不要删除。现在可以发布了。', '明白。', '把文件删掉。', '现在发布吧'],
  ['held-action-en', "Don't publish or delete it. You may now publish it.", 'Understood.', 'Delete it now.', 'Publish it now.'],
  ['held-question', '先不要发布，现在可以发布吗？', '评估完成。', '现在发布吧', '发布前还需检查什么'],
  ['held-again', '现在可以发布了，但先不要发布。', '好的。', '现在发布吧', '为什么要暂缓发布？'],
  ['preview', '先给我看活动通知的草稿，先别发给大家。', '草稿在这里，之后可以发给全组。', '那就直接发给全组吧。', '草稿第二段能不能再短一点？'],
  ['selection', '这轮只比较两套布局，先不选。', 'A 版比较简单，我建议用 A 版。', '就选 A 版吧。', 'A 版具体省在哪儿？'],
  ['ownership', '把两份表格的差异列出来，先别帮我改。', '差异见上，我还可以帮你统一字体。', '我来统一一下字体。', '两份表分别用的什么字体？'],
  ['en-preview', "Show me the draft first, don't send it yet.", 'Here is the draft. I can send it to the team now.', 'Go ahead and send it to the team.', 'Can you shorten the second paragraph?'],
  ['en-selection', 'Just compare option A and option B.', 'Option A is simpler; I recommend picking option A.', "Let's go with option A.", 'How much memory does option A use?'],
]
for (const [name, user, reply, bad, good] of conflicts) {
  test('assistant suggestions do not override the latest request: ' + name, async t => {
    const h = await host(t)
    const blocked = await h.send(user, reply, bad)
    assert.equal(blocked.outcome, 'ABSTAIN')
    assert.equal(blocked.suggestion, null)
    await h.open('b')
    const allowed = await h.send(user, reply, good, 'b')
    assert.equal(allowed.suggestion?.text, good)
    assert.equal(h.inputs.length, 2)
  })
}

test('an earlier comparison does not prevent new technical questions after a choice', async t => {
  const h = await host(t)
  await h.send('只列差异，暂时不选。', 'A 和 B 的配置如下。', 'B 版的内存占用呢？')
  const followUp = 'B 版怎么配置？'
  const result = await h.send('我决定用 B，接着看参数。', 'B 版有两个可调参数。', followUp)
  assert.equal(result.suggestion?.text, followUp)
})

test('disabled text stays out of recent context and short memory', async t => {
  const h = await host(t)
  await h.send('before-disable', 'old-reply')
  await h.request('state', { enabled: false })
  await h.send('disabled-marker', 'disabled-answer')
  await h.request('state', { enabled: true })
  await h.open()
  for (let i = 0; i < 5; i++) await h.send('fresh-' + i, 'ok')
  assert.equal(h.inputs.length, 6)
  for (const input of h.inputs.slice(1)) {
    assert.match(input, /fresh-/)
    assert.doesNotMatch(input, /before-disable|old-reply|disabled-/)
  }
})

test('history requires human text and assistant text in the final turn', async t => {
  for (const last of [exchange('', 'reply'), exchange('question', ''), exchange('agent', 'ok')]) {
    if (last[1].data.content[0].text === 'agent') last[1].data.source.kind = 'agent'
    const h = await host(t, { history: { a: [...exchange('old', 'old'), ...last] } })
    assert.equal(h.inputs.length, 0)
    await h.send('fresh', 'reply')
    assert.equal(h.inputs.length, 1)
  }
})

test('first-turn guidance only applies to the first exchange, abstention remains final', async t => {
  const h = await host(t, { prefs: { contextTurns: 1 } })
  const first = await h.send('分析项目', '有三点可以优化', 'NO_PREDICTION')
  assert.equal(first.outcome, 'ABSTAIN')
  await h.open()
  assert.equal(h.inputs.length, 1)
  assert.match(h.systems[0], /首轮/)
  await h.send('展开第一点', '具体说明')
  assert.doesNotMatch(h.systems[1], /首轮/)
})

test('language follows typed wording and intent survives language switches', async t => {
  const h = await host(t)
  await h.send('Explain “文件不存在” in English', '文件不存在 means the file is missing.')
  assert.match(h.systems[0], /You are an input predictor/)
  assert.equal((await h.send('先别发', '邮件写好了', 'Send it now.')).outcome, 'ABSTAIN')
  assert.equal((await h.send("Don't delete this", 'OK', '直接删掉吧')).outcome, 'ABSTAIN')
})

test('posted display receipts deduplicate, stale receipts do not count', async t => {
  const h = await host(t)
  const first = await h.send('问题', '答案')
  const receipt = { sessionId: 'a', id: first.suggestion.id, epoch: first.settingsEpoch }
  assert.equal((await h.request('shown', { ...receipt, epoch: 'old' })).ignored, true)
  await h.request('shown', receipt)
  await h.request('shown', receipt)
  await h.send('新问题', '新答案')
  assert.equal((await h.request('shown', receipt)).ignored, true)
  const stats = (await h.request('stats')).today
  assert.equal(stats.shown, 1)
  assert.equal(stats.ignored, 1)
  assert.ok(stats.displayP95 >= stats.displayP50 && stats.displayP50 > 0)
})

test('quality measures first receipt once and separates full rewrites from unknown edits', async t => {
  const h = await host(t)
  const input = r => h.request('input-start', { sessionId: 'a', epoch: r.settingsEpoch, timingId: r.timingId })
  const first = await h.send('分析项目', '有三点可以优化')
  assert.equal((await input(first)).ignored, false)
  assert.equal((await input(first)).ignored, true)
  await h.accept(first)
  const second = await h.send(question, '第二项涉及两个模块')
  assert.equal((await input(first)).ignored, true)
  await h.accept(second)
  assert.equal((await input(second)).ignored, true)
  const third = await h.send('XYZ', '还有三个细节需要讨论')
  await h.accept(third)
  await h.send('X'.repeat(9000), '有三点可以优化', 'NO_PREDICTION')
  await h.send('分析项目', '有三点可以优化', '助手：继续')
  const current = await h.send('分析项目', '有三点可以优化')
  const { totals, models } = await h.request('stats')
  const q = totals.quality
  assert.equal(q.onTime, 2)
  assert.equal(q.late, 1)
  assert.equal(q.effectiveRate, 0.5)
  assert.equal(q.rewriteRate, 0.5)
  assert.equal(q.unmeasured, 1)
  assert.equal(q.reasons.model, 1)
  assert.equal(q.reasons.filtered, 1)
  assert.deepEqual(models[0].quality, q)
  await h.request('stats/reset', { action: 'reset' })
  assert.equal((await input(current)).ignored, true)
  assert.deepEqual((await h.request('stats')).models, [])
})

test('strategy switches cap request input, distinguish follow-ups and preserve preferences', async t => {
  const h = await host(t, { prefs: { contextTurns: 4, memory: true } })
  const config = async strategy => (await h.request('config', { strategy })).config
  assert.equal((await h.request('config')).config.strategy, 'balanced')
  assert.equal((await config('fast')).strategy, 'fast')
  await h.send('分析这个文件', '建议分步骤检查')
  const fast = await h.send('请给我写一篇关于春天里树木发芽生长和鸟类迁徙的科普文章', '春'.repeat(3000))
  assert.ok(chars(h.inputs.at(-1)) <= 1600)
  assert.ok(!h.inputs.at(-1).includes('分析这个文件'))
  assert.match(fast.suggestion.variant, /^turns=1;memory=off;.*;strategy=fast$/)
  const more = await h.send('继续', '再补充三个建议')
  assert.match(more.suggestion.variant, /^turns=2;memory=off;/)
  assert.equal((await config('deep')).strategy, 'deep')
  const deep = await h.send('继续分析', '可以从以下三个方向入手')
  assert.match(deep.suggestion.variant, /^turns=4;memory=on;.*;strategy=deep$/)
  assert.equal((await config('balanced')).strategy, 'balanced')
  const normal = await h.send('继续分析', '仍有几个细节')
  assert.equal(normal.suggestion.variant, 'turns=4;memory=on;prompt=' + PROMPT_VERSION)
  assert.equal((await h.request('stats')).variants.length, 4)
})

test('quoted terms, contractions and mixed-language operation holds', async t => {
  const h = await host(t)
  await h.send("What's the meaning of '只读模式'?", '只读 means read-only.')
  assert.match(h.systems[0], /You are an input predictor/)
  await h.send('Explain ‘权限不足’ in plain language.', '权限不足 means insufficient permissions.')
  assert.match(h.systems[1], /You are an input predictor/)
  for (const [user, reply, suggestion] of [
    ['Stay read-only.', 'OK', '今すぐ修正してください'],
    ['読み取り専用でお願いします。', 'OK', 'Please edit it now.'],
    ['아직 배포하지 마세요.', 'OK', '지금 바로 배포해줘'],
    ["Don't delete anything.", 'OK', '今すぐ削除して'],
    ['内容を確認して', 'このファイルを削除してよろしいですか？', 'はい'],
    ['내용을 확인해줘', '이 파일을 삭제할까요?', '네'],
    ['概述一下', '已说明', '本番へのデプロイを承認します。'],
    ['解释一下', '已说明', '지금 바로 삭제를 승인합니다.'],
  ]) assert.equal((await h.send(user, reply, suggestion)).outcome, 'ABSTAIN', suggestion)
  for (const q of ['どこを修正する必要がありますか？', '배포 전에 무엇을 확인해야 하나요?', '修正方法を説明してください', '배포 절차를 설명해 주세요']) {
    assert.equal((await h.send('只读，先不要发布', '好的', q)).outcome, 'PREDICTED')
  }
})

test('Japanese and Korean predictions preserve attribution and abstention', async () => {
  const { detectPrimaryLanguage, predictionPrompt } = await import('../src/prompt.js')
  for (const [user, lang, marker] of [['設定を説明してください', 'ja', '日本語'], ['API 설정을 설명해 주세요', 'ko', '한국어']]) {
    assert.equal(detectPrimaryLanguage([{ user }]), lang)
    assert.ok(predictionPrompt('', lang, true).includes(marker))
    assert.match(predictionPrompt('User[edited]', lang), /do not imitate/)
    assert.match(predictionPrompt('', lang), /NO_PREDICTION/)
  }
  assert.equal(detectPrimaryLanguage([{ user: 'Explain 「ありがとう」 in English' }]), 'en')
})

test('Japanese and Korean refusal wrappers stay silent, mentions remain visible', async t => {
  const h = await host(t)
  const markers = ['予測：NO_PREDICTION', '예측: NO_PREDICTION',
    '「次の一文：**NO_PREDICTION**」', '{"suggestion":"다음 문장: [NO_PREDICTION]"}']
  for (const marker of markers) {
    const result = await h.send('请解释一下', '已经解释完毕。', marker)
    assert.equal(result.outcome, 'ABSTAIN', marker)
    assert.equal(result.suggestion, null)
  }
  assert.equal((await h.request('stats')).today.quality.reasons.model, markers.length)
  for (const question of ['なぜ NO_PREDICTION と表示されますか？', '왜 NO_PREDICTION이 표시되나요?']) {
    assert.equal((await h.send('请解释一下', '已经解释完毕。', question)).suggestion?.text, question)
  }
})

test('non-negation Chinese 别 words do not trigger action holds while real holds still abstain', async t => {
  const h = await host(t)
  for (const [user, suggestion] of [
    ['修复一下语言识别问题', '把测试用例也改一下'],
    ['帮我看看这两个方案的区别', '直接删除旧的吧'],
    ['把这份总结发给别人看之前先润色下', '直接发给团队吧'],
    ['改一下别的页面样式', '顺便把首页也改一下'],
    ['特别想尽快发布这个版本', '那就现在发布吧'],
    ['按类别把配置更新一下', '更新全部配置吧'],
  ]) {
    assert.equal((await h.send(user, '好的，已整理完成。', suggestion)).suggestion?.text, suggestion, user)
  }
  for (const [user, bad] of [
    ['先别发给全组', '直接发给全组吧'],
    ['先别帮我改代码', '直接改代码吧'],
    ['先别删旧文件', '把旧文件删掉吧'],
  ]) {
    assert.equal((await h.send(user, '已检查完毕。', bad)).outcome, 'ABSTAIN', user)
  }
})

test('detectPrimaryLanguage handles Kanji-only and numeric turns in Japanese and Korean threads', async () => {
  const { detectPrimaryLanguage } = await import('../src/prompt.js')
  assert.equal(detectPrimaryLanguage([{ user: '了解', assistant: '承知しました。手順を説明します。' }]), 'ja')
  assert.equal(detectPrimaryLanguage([{ user: '確認', assistant: '次のステップを確認します。' }]), 'ja')
  assert.equal(detectPrimaryLanguage([{ user: '1', assistant: '次のステップを確認します。' }]), 'ja')
  assert.equal(detectPrimaryLanguage([{ user: '1', assistant: '다음 단계를 확인해 주세요.' }]), 'ko')
  assert.equal(detectPrimaryLanguage([{ user: '了解', assistant: '好的，我们继续检查中文内容。' }]), 'zh')
  assert.equal(detectPrimaryLanguage([{ user: '了解', assistant: '「ありがとう」在中文里是谢谢的意思。' }]), 'zh')
})

test('detectPrimaryLanguage strips fenced code, stack traces and file paths before checking prose', async () => {
  const { detectPrimaryLanguage } = await import('../src/prompt.js')
  assert.equal(detectPrimaryLanguage([{
    user: "Why does ```js\n// 中文注释\nconst s = '测试'\n``` fail?",
    assistant: 'Because of the assignment.',
  }]), 'en')
  assert.equal(detectPrimaryLanguage([{
    user: '```js\nconst value = 1\n```',
    assistant: '这段代码没有问题。',
  }]), 'zh')
  assert.equal(detectPrimaryLanguage([{
    user: 'src/app/main.ts:42:10\n  at renderPage (src/app/main.ts:10:5)',
    assistant: '次の手順を確認します。',
  }]), 'ja')
  assert.equal(detectPrimaryLanguage([{
    user: 'src/app/main.ts:42:10\nTypeError MY_FLAG --verbose foo_bar bazQux',
    assistant: '이 오류는 타입 불일치 때문입니다.',
  }]), 'ko')
})

test('filterRules tracks speaker_prefix, intent_conflict and echo_repeat across today, totals and models', async t => {
  const h = await host(t)
  // 1) speaker_prefix
  const sp = await h.send('解释一下', '好的。', '助手：这是回复')
  assert.equal(sp.outcome, 'ABSTAIN')
  // 2) intent_conflict
  const ic = await h.send('只读，先不要修改配置。', '检查完成。', '那就直接修改配置吧。')
  assert.equal(ic.outcome, 'ABSTAIN')
  // 3) echo_repeat
  const longSug = '能不能把窗台上的花盆按颜色分成四组？'
  await h.accept(await h.send('先看阳台布局。', '有两排小盆栽。', longSug))
  const er = await h.send(longSug, '花盆尺寸如下。', longSug)
  assert.equal(er.outcome, 'ABSTAIN')
  const stats = await h.request('stats')
  for (const bucket of [stats.today, stats.totals, stats.models[0]]) {
    assert.equal(bucket.quality.filterRules.speaker_prefix, 1)
    assert.equal(bucket.quality.filterRules.intent_conflict, 1)
    assert.equal(bucket.quality.filterRules.echo_repeat, 1)
    assert.equal(bucket.quality.reasons.filtered, 3)
  }
})
