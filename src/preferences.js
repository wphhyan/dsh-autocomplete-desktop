/**
 * Optional local expression preferences. The host gates collection and use.
 * No identifiers, dates, message text, or model output enter the profile.
 */
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

const MAX_SAMPLES = 1_000_000_000
const MAX_LENGTH = 8000
const MIN_SAMPLES = 8
const lengthClass = n => n <= 12 ? 'short' : n <= 40 ? 'medium' : 'long'
const emptyRow = () => ({ resolved: 0, effective: 0, rewritten: 0 })
const emptyProfile = () => ({
  version: 1, samples: 0, lengthSum: 0, short: 0, long: 0, questions: 0, punctuated: 0,
  byLength: { short: emptyRow(), medium: emptyRow(), long: emptyRow() },
})

// Reject partial or unknown schemas. Do not silently rewrite a newer file.
function validShape(value, template) {
  if (typeof template === 'number') return Number.isSafeInteger(value) && value >= 0
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === Object.keys(template).length &&
    Object.entries(template).every(([k, v]) => Object.hasOwn(value, k) && validShape(value[k], v))
}

function valid(data) {
  if (!validShape(data, emptyProfile()) || data.version !== 1) return false
  const { samples, lengthSum, short, long, questions, punctuated } = data
  const medium = samples - short - long
  return samples <= MAX_SAMPLES && medium >= 0 && questions <= punctuated && punctuated <= samples &&
    lengthSum >= short + medium * 13 + long * 41 &&
    lengthSum <= short * 12 + medium * 40 + long * MAX_LENGTH &&
    Object.values(data.byLength).every(row =>
      row.resolved <= MAX_SAMPLES && row.effective + row.rewritten <= row.resolved)
}

function styleHint(data, lang) {
  if (data.samples < MIN_SAMPLES) return ''
  const en = lang === 'en'
  const traits = []
  const dominant = data.samples * 0.75
  if (data.short >= dominant) traits.push(en ? 'brief phrasing' : '措辞简短')
  else if (data.long >= dominant) traits.push(en ? 'fuller phrasing' : '措辞较完整')
  if (data.questions >= dominant) traits.push(en ? 'often uses questions' : '常用问句')
  else if (data.punctuated >= dominant) traits.push(en ? 'usually ends with punctuation' : '常带句末标点')
  else if (data.samples - data.punctuated >= dominant) traits.push(en ? 'often omits final punctuation' : '常省略句末标点')
  if (!traits.length) return ''
  return en
    ? 'Style only, subject to the current conversation: ' + traits.join(', ') + '.'
    : '仅供措辞参考，以当前对话为准：' + traits.join('，') + '。'
}

// A stale host must not republish its cached profile after a different host
// cleared it. Compare file identity before writing, including absent files.
function identity(file) {
  try {
    const info = fs.lstatSync(file, { bigint: true })
    if (!info.isFile()) throw new Error('not a regular file')
    return { key: [info.dev, info.ino, info.mtimeNs, info.size].join('/'), size: info.size }
  } catch (err) {
    if (err.code === 'ENOENT') return null
    throw err
  }
}

export function createPreferences({ file, warn = () => {} }) {
  const persistent = Boolean(file)
  let data = emptyProfile()
  let original = null
  let readError = null
  let lastSaveError = null
  let timer = null
  let dirty = false

  if (persistent) {
    try {
      original = identity(file)
      if (original) {
        if (original.size > 4096) throw new Error('profile too large')
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
        if (!valid(parsed)) throw new Error('invalid profile')
        data = parsed
      }
    } catch {
      readError = 'PREFERENCES_READ_FAILED'
      warn('cannot read expression preferences', { code: readError })
    }
  }

  // Coalesce updates. Only a synchronous commit may rename the file, so
  // reset cannot race an earlier pending save in this host.
  function commit(next, clearing = false) {
    clearTimeout(timer)
    timer = null
    if (!persistent) return true
    const tmp = file + '.tmp-' + randomUUID()
    let created = false
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(tmp, JSON.stringify(next), { flag: 'wx', mode: 0o600 })
      created = true
      const updated = identity(tmp)
      const existing = identity(file)
      if (!clearing && existing?.key !== original?.key) throw new Error('profile changed')
      fs.renameSync(tmp, file)
      original = updated
      dirty = false
      lastSaveError = null
      return true
    } catch {
      if (created) {
        try { fs.unlinkSync(tmp) } catch { /* best effort */ }
      }
      if (!lastSaveError) warn('cannot save expression preferences', { code: 'PREFERENCES_WRITE_FAILED' })
      lastSaveError = 'PREFERENCES_WRITE_FAILED'
      return false
    }
  }

  function flush() {
    if (readError) return false
    return dirty ? commit(data) : !lastSaveError
  }

  function touch() {
    if (!persistent || timer) return
    dirty = true
    timer = setTimeout(flush, 150)
    timer.unref?.()
  }

  function observe(text) {
    if (readError || data.samples >= MAX_SAMPLES || typeof text !== 'string') return
    const value = text.trim()
    if (!value || value.length > MAX_LENGTH * 2) return
    const n = Array.from(value).length
    if (n > MAX_LENGTH) return
    data.samples++
    data.lengthSum += n
    if (lengthClass(n) === 'short') data.short++
    if (lengthClass(n) === 'long') data.long++
    if (/[?？]$/u.test(value)) data.questions++
    if (/[.!?。！？…]$/u.test(value)) data.punctuated++
    touch()
  }

  function feedback({ length, text, kind, retainedChars, measured } = {}) {
    if (readError) return
    const n = length ?? (typeof text === 'string' && text.length <= MAX_LENGTH * 2 ? Array.from(text.trim()).length : 0)
    if (!Number.isSafeInteger(n) || n < 1 || n > MAX_LENGTH) return
    const row = data.byLength[lengthClass(n)]
    if (row.resolved >= MAX_SAMPLES) return
    if (kind === 'edited') {
      if (measured === false || !Number.isSafeInteger(retainedChars) || retainedChars < 0 || retainedChars > n) return
      if (retainedChars === 0) row.rewritten++
      else row.effective++
    } else if (kind === 'unchanged') row.effective++
    else if (kind !== 'ignored') return
    row.resolved++
    touch()
  }

  function snapshot() {
    const rate = value => data.samples ? value / data.samples : null
    return {
      hints: { zh: hint('zh'), en: hint('en') },
      samples: data.samples, meanLength: rate(data.lengthSum), shortRate: rate(data.short),
      questionRate: rate(data.questions), punctuationRate: rate(data.punctuated),
      byLength: structuredClone(data.byLength), persistent, readError, lastSaveError,
    }
  }

  function reset() {
    const next = emptyProfile()
    if (!commit(next, true)) return false
    data = next
    readError = null
    return true
  }

  function hint(lang) {
    return readError || lastSaveError ? '' : styleHint(data, lang)
  }

  return { observe, feedback, snapshot, hint, reset, flush }
}
