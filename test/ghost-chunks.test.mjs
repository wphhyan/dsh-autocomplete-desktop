import { test } from 'node:test'
import assert from 'node:assert/strict'
import { firstSuggestionChunk, nextSuggestionChunk } from '../client/ghost.js'

test('short suggestions return unchanged', () => {
  assert.equal(firstSuggestionChunk('继续测试'), '继续测试')
  assert.equal(firstSuggestionChunk('ok'), 'ok')
  assert.equal(firstSuggestionChunk(''), '')
})

test('CJK clause punctuation splits at the first natural break', () => {
  assert.equal(firstSuggestionChunk('先检查配置文件，再重新跑一次。'), '先检查配置文件，')
  assert.equal(firstSuggestionChunk('你这输出的是什么？日期都对不上。'), '你这输出的是什么？')
})

test('mixed Chinese and English avoids splitting inside ASCII identifiers', () => {
  assert.equal(firstSuggestionChunk('检查一下 package.json 的配置'), '检查一下 package.json ')
  assert.equal(nextSuggestionChunk('检查一下 package.json 的配置', '检查一下 package.json '), '的配置')
  // Very long trailing ASCII identifier snaps back before the token
  assert.equal(firstSuggestionChunk('看一下 verylongidentifiername'), '看一下 ')
})

test('leading whitespace is preserved and still triggers CJK detection', () => {
  assert.equal(firstSuggestionChunk(' 继续检查一下后面的步骤。'), ' 继续检查一下')
  assert.equal(firstSuggestionChunk(' test 吧。'), ' test 吧。')
})

test('English suggestions cut on punctuation or word tokens', () => {
  assert.equal(firstSuggestionChunk('Check the logs, then rerun tests.'), 'Check the logs, ')
  assert.equal(firstSuggestionChunk('run all unit tests now'), 'run all unit ')
})

test('nextSuggestionChunk steps to completion, normalizes NBSP, and rejects non-prefix drafts', () => {
  const full = '先检查一下 package.json 的配置，再运行 npm test 确认。'
  let draft = ''
  const steps = []
  while (draft !== full) {
    const chunk = draft === '' ? firstSuggestionChunk(full) : nextSuggestionChunk(full, draft)
    assert.ok(chunk, 'expected chunk after ' + JSON.stringify(draft))
    steps.push(chunk)
    draft += chunk
    assert.ok(steps.length <= 6, 'too many steps: ' + JSON.stringify(steps))
  }
  assert.equal(steps.join(''), full)
  assert.ok(steps.length >= 2)
  assert.equal(nextSuggestionChunk(full, full), '')
  assert.equal(nextSuggestionChunk(full, '用户手打改动'), '')
  assert.equal(nextSuggestionChunk('hello world foo bar', 'hello\u00A0world '), 'foo bar')
})
