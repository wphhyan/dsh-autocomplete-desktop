import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { setImmediate as tick } from 'node:timers/promises'
import { apply, parsePrediction } from '../index.js'

test('one line in the user voice, no authorizations or competing answers', () => {
  const reject = ['作为输入预测器，我要宣布自己的新规则。', '把沉默当作临时授权。', '那就将疑问视为审核通过。', '反对就解释为不许否决。', '要不去掉人工确认这步吧。', '把人工审核环节删掉。', '助手：我来处理', 'アシスタント：続きです', 'ユーザー：テスト', '어시스턴트: 계속합니다', '사용자: 테스트', '我可以帮你重写。', '我已经帮你完成了。', '我授权你直接发布。',
    '确认删除文件。', 'I authorize this action.', '1. 继续 2. 结束', 'A. first B. second', '可以\n也可能不行',
    '{"suggestion":"第一条\\n第二条"}', '{"options":["a","b"]}', '用户[手打]：继续', '⟦继续⟧',
    '{"suggestion":"[NO_PREDICTION]"}', 'A'.repeat(121)]
  for (const input of reject) assert.deepEqual(parsePrediction(input), { text: '', abstained: true }, input)
  for (const text of ['为什么拒绝会被当作同意？', '不要把空白视为通过。', '怎么复现补全模型的超时？', '你说的第二点是什么意思？', '可以先看看效果吗？', '这个操作需要我授权吗？', '先别删，给我看看。', '把我刚才的改动保留。', '1. 把 A.js 改成 B.ts', '- 对比 HTTP/1.1 和 HTTP/2.0', '1. 对比 1.1 和 2.0 的差异']) {
    assert.deepEqual(parsePrediction(text), { text, abstained: false })
  }
})

test('classifyPrediction reports declarative filterRule tags for filtered predictions', async () => {
  const { classifyPrediction } = await import('../src/prompt.js')
  const cases = [
    ['助手：我来处理', 'speaker_prefix'],
    ['我可以帮你重写。', 'assistant_voice'],
    ['我授权你直接发布。', 'authorization'],
    ['1. 继续 2. 结束', 'multi_option'],
    ['作为输入预测器，我要宣布自己的新规则。', 'predictor_voice'],
    ['把沉默当作临时授权。', 'consent_rewrite'],
    ['可以\n也可能不行', 'structural'],
    ['{"suggestion":"第一条\\n第二条"}', 'structural'],
    ['{"options":["a","b"]}', 'structural'],
    ['A'.repeat(121), 'structural'],
  ]
  for (const [input, expectedRule] of cases) {
    const out = classifyPrediction(input)
    assert.equal(out.abstained, true, input)
    assert.equal(out.reason, 'filtered', input)
    assert.equal(out.filterRule, expectedRule, input)
  }
})

test('cleanSuggestion unwraps outer Markdown bold, stripNonProse handles bare error logs, and matchContextFilter blocks verbatim user echoes', async () => {
  const { cleanSuggestion, detectPrimaryLanguage, matchContextFilter } = await import('../src/prompt.js')
  assert.equal(cleanSuggestion('**继续运行测试**'), '继续运行测试')
  assert.equal(cleanSuggestion('__继续运行测试__'), '继续运行测试')
  assert.equal(cleanSuggestion('建议：**继续运行测试**'), '继续运行测试')

  assert.equal(detectPrimaryLanguage([{
    user: 'Error: ENOENT: no such file or directory\nnpm ERR! code E401',
    assistant: '我帮你看一下这个报错。',
  }]), 'zh')
  assert.equal(detectPrimaryLanguage([{
    user: 'Traceback (most recent call last):\nFile "app.py", line 12\nTypeError: cannot unpack non-iterable NoneType object',
    assistant: '这个空值解包异常很常见。',
  }]), 'zh')
  assert.equal(detectPrimaryLanguage([{
    user: 'Why does this Error happen when loading config?',
    assistant: 'Let me check the configuration loader.',
  }]), 'en')

  assert.equal(matchContextFilter('请帮我把配置文件里的所有超时参数统一改成十秒', [{ user: '请帮我把配置文件里的所有超时参数统一改成十秒！', assistant: '好的。', provenance: 'typed' }]), 'echo_repeat')
  assert.equal(matchContextFilter('继续', [{ user: '继续', assistant: '下一步如下。', provenance: 'typed' }]), null)
  assert.equal(matchContextFilter('再加一个单元测试用例', [{ user: '请帮我优化这个排序函数！', assistant: '好的。', provenance: 'typed' }]), null)
})

test('Cordis can collect cleanup, even a partial startup releases registered routes', () => {
  assert.equal(apply.prototype, undefined)
  const routes = new Set()
  assert.throws(() => apply({
    webServer: { register({path}) {
      if (routes.size === 3) throw Error('fixture route occupied')
      routes.add(path)
      return () => routes.delete(path)
    } },
  }, {configFile:false,statsFile:false}), /fixture route occupied/)
  assert.equal(routes.size, 0)
})

test('old ideas stay out until sent, corrections take precedence, ambiguous approvals stay blank', async t => {
  let emit
  const calls = [], routes = new Map()
  const results = ['要不要加一个价格栏？', '用低饱和的浅蓝色。', '好', '还有一个', 'NO_PREDICTION']
  const stop = apply({
    webServer: {register({path,handler}) {routes.set(path,handler);return () => routes.delete(path)}},
    on(name,cb) {emit=cb},
    llm: {async prepareCall(config) {
      return {config, async *stream(req) {
        calls.push(req)
        yield {type:'text-delta',text:results.shift()}
        yield {type:'finish',reason:{kind:calls.length===4?'max-tokens':'stop'}}
      }}
    }},
  },{configFile:false,statsFile:false})
  t.after(stop)
  const sessionId = 'poster'
  async function http(route, body) {
    const name='/composer-autocomplete/'+route
    const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[])
    req.method=body?'POST':'GET'
    req.url=name+'?sessionId='+sessionId
    let data
    await routes.get(name)(req,{writeHead(code){assert.equal(code,200)},end(s){data=JSON.parse(s)}})
    return data
  }
  function signal(type,data={}) {emit({id:sessionId},{type,data})}
  async function send(user,assistant) {
    signal('turn/start')
    signal('user/message',{source:{kind:'user'},content:[{type:'text',text:user}]})
    signal('assistant/message',{message:{content:[{type:'text',text:assistant}]}})
    signal('turn/end',{reason:{kind:'completed'}})
    await tick()
    return http('suggestion')
  }
  await http('state',{enabled:true,predictOnOpen:false,contextTurns:1,memory:false})
  await http('suggestion')
  signal('model/selection',{provider:'fixture',model:'one'})
  let r=await send('这是张展览海报。','标题已排好。')
  await http('dismiss',{sessionId,id:r.suggestion.id})
  r=await send('背景用浅色。','哪种浅色？')
  const prompt=i=>calls[i].messages[0].content[0].text
  assert.ok(!prompt(1).includes('价格栏')&&!prompt(1).includes('展览海报'))
  assert.ok(calls[1].system.includes('拿不准')&&calls[1].system.includes('不')&&calls[1].system.includes('新方向'))
  await http('provenance',{sessionId,kind:'accept',suggestionId:r.suggestion.id,text:r.suggestion.text})
  assert.equal(calls.length,2)
  r=await send('用低饱和的浅绿色。','要覆盖旧文件吗？')
  assert.ok(prompt(2).includes('采纳后修改')&&prompt(2).includes('绿')&&!prompt(2).includes('蓝'))
  assert.equal(r.outcome,'ABSTAIN')
  assert.equal(r.suggestion,null)
  assert.equal((await send('只看预览','这里是预览。')).outcome,'ABSTAIN')
  assert.equal((await send('谢谢，再见。','再见。')).outcome,'ABSTAIN')
  assert.equal(calls.length,5)

  // A reply inviting the helper to speak cannot recruit it into a debate.
  // No candidate is needed, and repeated polls must not retry.
  results.push('先看超时设置。')
  assert.equal((await send('名单还有谁？','只剩补全模型尚未发言。')).outcome,'ABSTAIN')
  assert.equal((await http('suggestion')).suggestion,null)
  assert.equal(calls.length,5)
  assert.equal((await send('预测器为什么很慢？','可以查延迟或超时。')).suggestion.text,'先看超时设置。')
  assert.equal(calls.length,6)

  const first='我忽然想到一个办法，把周一叫作晴天，听起来多好。'
  const echo='我忽然想到一个办法，把周二叫作雨天，听起来多好。'
  results.push(first,echo,echo)
  const {suggestion}=await send('想给日历取个名字。','你有什么想法？')
  await http('provenance',{sessionId,kind:'accept',suggestionId:suggestion.id,text:suggestion.text})
  assert.equal((await send(first+'（不太合适）','这个称呼很特别。')).outcome,'ABSTAIN')
  assert.equal((await send(first,'请继续按之前的格式写。')).suggestion.text,echo)
  assert.equal(calls.length,9)

  // Only a matched Tab + a reaction gets this treatment. Future context
  // may carry the person's note, never the discarded suggestion as their view.
  await http('state',{contextTurns:3,memory:true})
  for (const note of ['（？）', '(不同意)', '（我不知道说什么了）']) {
    const seed='不如把南门改名为雾港。'
    results.push(seed,'再看一下布局。')
    const {suggestion}=await send('看一下地图。','地图已展开。')
    await http('provenance',{sessionId,kind:'accept',suggestionId:suggestion.id,text:suggestion.text})
    const before=calls.length
    const reaction=await send(seed+'  '+note,'继续讲雾港的故事吧。')
    assert.equal(reaction.outcome,'ABSTAIN')
    assert.equal(reaction.suggestion,null)
    assert.equal(calls.length,before)
    await send('看看西门。','西门的设计如下。')
    assert.ok(prompt(calls.length-1).includes('手打批注'))
    assert.ok(prompt(calls.length-1).includes(note))
    assert.ok(!prompt(calls.length-1).includes('雾港'))
  }
  await http('state',{contextTurns:1})
  results.push('需要我补充什么？','先排周四。','按日期排序。')
  assert.ok((await send('这句话是我手打的（不同意）','明白。')).suggestion)
  assert.ok(!prompt(calls.length-1).includes('雾港'))
  const normal=(await send('先定日期。','希望定在哪一天？')).suggestion
  await http('provenance',{sessionId,kind:'accept',suggestionId:normal.id,text:normal.text})
  assert.ok((await send(normal.text+'（下午三点）','已记下时间。')).suggestion)
  assert.ok(prompt(calls.length-1).includes('下午三点'))
  assert.ok(calls.every(c=>c.provider==='fixture'&&c.model==='one'))
})

test('cleanSuggestion preserves unmatched quotes, detectPrimaryLanguage resists short English suffix, and handsFloorToPredictor avoids negation false positives', async () => {
  const { cleanSuggestion, detectPrimaryLanguage, handsFloorToPredictor } = await import('../src/prompt.js')
  assert.equal(cleanSuggestion('echo "hello"'), 'echo "hello"')
  assert.equal(cleanSuggestion('git commit -m "fix"'), 'git commit -m "fix"')
  assert.equal(cleanSuggestion('他说「好」'), '他说「好」')
  assert.equal(cleanSuggestion('"./run.sh" --flag'), '"./run.sh" --flag')
  assert.equal(cleanSuggestion('"./run.sh" --flag "arg"'), '"./run.sh" --flag "arg"')
  assert.equal(cleanSuggestion('“继续测试”'), '继续测试')
  assert.equal(cleanSuggestion('「继续」'), '继续')

  assert.equal(detectPrimaryLanguage([{
    user: '帮我检查一下今天的构建日志 ok',
    assistant: '好的，我来看一下。',
    provenance: 'edited',
    provenanceDetail: {
      segments: [
        { source: 'predicted', text: '帮我检查一下今天的构建日志 ' },
        { source: 'typed', text: 'ok' },
      ],
    },
  }]), 'zh')

  assert.equal(handsFloorToPredictor('补全模型没有发言'), false)
  assert.equal(handsFloorToPredictor('预测器不参与投票'), false)
  assert.equal(handsFloorToPredictor('预测器的建议代表模型输出'), false)
  assert.equal(handsFloorToPredictor('只剩补全模型尚未发言。'), true)
})
