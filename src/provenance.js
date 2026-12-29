/**
 * Text extraction, character-level Tab provenance diffing, and session log
 * exchange extraction. Pure JS with zero external dependencies.
 */

import { sessionRoute } from './models.js'
import { CONTEXT_TURNS_DEFAULT, CONTEXT_TURNS_MAX, CONTEXT_TURNS_MIN } from './contract.js'

export function countChars(text) {
  return Array.from(String(text ?? '')).length
}

export function excerpt(text, limit) {
  const chars = Array.from(String(text || ''))
  if (limit <= 0) return ''
  if (chars.length <= limit) return chars.join('')
  // Keep the opening request or conclusion and the most recent correction
  // or follow-up. An ellipsis makes the missing middle explicit.
  const head = Math.floor((limit - 1) / 3)
  return chars.slice(0, head).join('') + '…' + chars.slice(chars.length - limit + head + 1).join('')
}

/** A short, deterministic gist of an assistant reply for compressed memory. */
export function assistantGist(text, limit = 90) {
  let s = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\r/g, '')
  const lines = s.split('\n')
    .map((line) => line.replace(/^\s*(?:#{1,6}\s+|[-*+>]\s+|\d+[.)、]\s*)/, '').replace(/\*\*|__/g, '').trim())
    .filter(Boolean)
  s = lines.join(' ').replace(/\s+/g, ' ').trim()
  return excerpt(s, limit)
}

/** Human/model-readable provenance label for a user prompt in the context. */
export function provenanceLabel(provenance, lang = 'zh') {
  if (lang === 'en') {
    switch (provenance) {
      case 'accepted': return 'accepted'
      case 'edited': return 'edited'
      case 'typed': return 'typed'
      case 'reaction': return 'note'
      default: return 'unknown'
    }
  }
  switch (provenance) {
    case 'accepted': return '采纳未改'
    case 'edited': return '采纳后修改'
    case 'typed': return '手打'
    case 'reaction': return '手打批注'
    default: return '来源未知'
  }
}

function normalizedForDiff(text) {
  return String(text ?? '').replace(/\r\n/g, '\n').trim()
}

// Only an actual Tab receipt plus an intact prefix establishes who wrote
// which part. Parentheses alone (including in restored history) prove nothing.
export function reactionAfterTab(text, accepted) {
  if (!accepted) return ''
  const prefix = normalizedForDiff(accepted)
  const sent = normalizedForDiff(text)
  if (!prefix || !sent.startsWith(prefix)) return ''
  const note = sent.slice(prefix.length).trim()
  const match = note.match(/^(?:（([^（）]+)）|\(([^()]+)\))[。.!！?？]*$/u)
  if (!match) return ''
  const words = (match[1] || match[2]).trim()
  if (/^[\s\p{P}\p{S}]+$/u.test(words)) return note
  const reaction = words.replace(/[。.!！?？…\s]+$/u, '')
  return /^(?:(?:好吧|呃|嗯)[，, ]*)?(?:不准|不行|不同意|不允许|拒绝|否决|驳回|反对|不对|算了|(?:我)?(?:也)?(?:拿不准|不确定|不知道(?:该)?说(?:啥|什么)?(?:了)?|无话可说)|no|nope|not sure|i don['’]t know what to say)$/iu.test(reaction) ? note : ''
}

function pushRun(ops, source, ch) {
  const last = ops[ops.length - 1]
  if (last && last.source === source) last.text += ch
  else ops.push({ source, text: ch })
}

function mergeRuns(ops) {
  const out = []
  for (const op of ops) {
    if (!op.text) continue
    const last = out[out.length - 1]
    if (last && last.source === op.source) last.text += op.text
    else out.push({ source: op.source, text: op.text })
  }
  return out
}

/**
 * Character-level provenance for one real user message.
 *
 * An accepted draft can be edited before sending. Keep the original meaning
 * of the final message, distinguishing typed and retained runs for the
 * helper and the metrics. Very short or punctuation-only matches are ignored.
 */
export function analyzeProvenance(finalText, acceptedText) {
  const finalTrim = normalizedForDiff(finalText)
  const acceptedTrim = acceptedText == null ? '' : normalizedForDiff(acceptedText)
  const finalChars = Array.from(finalTrim)
  if (!acceptedTrim) {
    return {
      kind: 'typed', typedChars: finalChars.length, retainedChars: 0,
      segments: finalChars.length ? [{ source: 'typed', text: finalTrim }] : [],
    }
  }
  const acceptedChars = Array.from(acceptedTrim)
  if (finalTrim === acceptedTrim) {
    return {
      kind: 'accepted', typedChars: 0, retainedChars: acceptedChars.length,
      segments: [{ source: 'predicted', text: acceptedTrim }],
    }
  }
  // Very long manual messages are usually wholly new text; skip the O(n*m)
  // diff rather than stalling the session event handler.
  if (acceptedChars.length > 800 || finalChars.length > 8000) {
    return {
      kind: 'edited', typedChars: finalChars.length, retainedChars: 0, measured: false,
      segments: finalChars.length ? [{ source: 'typed', text: finalTrim }] : [],
    }
  }
  const n = acceptedChars.length
  const m = finalChars.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = acceptedChars[i] === finalChars[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const ops = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (acceptedChars[i] === finalChars[j]) {
      pushRun(ops, 'predicted', finalChars[j])
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1 // predicted character dropped by the user
    } else {
      pushRun(ops, 'typed', finalChars[j])
      j += 1
    }
  }
  while (j < m) {
    pushRun(ops, 'typed', finalChars[j])
    j += 1
  }
  // Drop incidental matches; they are user-typed/retyped text, not reused prediction.
  const cleaned = mergeRuns(ops).map((run) => {
    if (run.source !== 'predicted') return run
    const chars = Array.from(run.text)
    const meaningful = chars.length >= 3 && !/^[\s\p{P}\p{S}]+$/u.test(run.text)
    return meaningful ? run : { source: 'typed', text: run.text }
  })
  const segments = mergeRuns(cleaned)
  let retainedChars = 0
  let typedChars = 0
  for (const seg of segments) {
    if (seg.source === 'predicted') retainedChars += countChars(seg.text)
    else typedChars += countChars(seg.text)
  }
  return { kind: 'edited', typedChars, retainedChars, segments }
}

/** The compact detail stored on an exchange (only accepted/edited need any). */
export function provenanceDetailOf(result) {
  if (!result) return null
  if (result.kind === 'accepted') {
    return { typedChars: 0, retainedChars: result.retainedChars }
  }
  if (result.kind === 'edited') {
    return {
      typedChars: result.typedChars, retainedChars: result.retainedChars,
      segments: Array.isArray(result.segments) ? result.segments.map((s) => ({ ...s })) : [],
    }
  }
  return null
}

/**
 * The user's text as shown to the helper model. For an edited message the
 * retained prediction spans are wrapped in ⟦…⟧ so the prompt can weight them
 * differently from the user's own words.
 */
export function promptUserText(exchange, clippedText, truncated) {
  if (!truncated && exchange && exchange.provenance === 'edited') {
    const segments = exchange.provenanceDetail?.segments
    if (Array.isArray(segments) && segments.some((s) => s.source === 'predicted' && s.text)) {
      return segments.map((s) => (s.source === 'predicted' ? '⟦' + s.text + '⟧' : s.text)).join('')
    }
  }
  return clippedText
}

/**
 * Render a user message for the prompt within `budget` characters (counted on
 * the displayed text, provenance markers included).
 */
export function fitUserDisplay(exchange, budget) {
  const room = Math.max(0, Math.floor(Number(budget) || 0))
  if (room <= 0) return ''
  const plain = String(exchange?.user ?? '')
  if (countChars(plain) <= room) {
    const marked = promptUserText(exchange, plain, false)
    return countChars(marked) <= room ? marked : plain
  }
  return excerpt(plain, room)
}

export function extractText(content) {
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block && block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join('\n').trim()
}

/**
 * Latest completed human/assistant exchange in a session event log.
 */
export function pickLastExchange(events) {
  let user = ''
  let assistant = ''
  let completed = false
  for (const ev of Array.isArray(events) ? events : []) {
    if (!ev || typeof ev.type !== 'string') continue
    if (ev.type === 'turn/start') {
      user = ''
      assistant = ''
      completed = false
    } else if (ev.type === 'user/message') {
      const data = ev.data
      if (data && data.source && data.source.kind === 'user') {
        const text = extractText(data.content)
        if (text) {
          user = text
          assistant = ''
          completed = false
        }
      }
    } else if (ev.type === 'assistant/message') {
      const text = extractText(ev.data?.message?.content)
      if (text) assistant = text
    } else if (ev.type === 'turn/end') {
      completed = ev.data?.reason?.kind === 'completed'
    }
  }
  return { user, assistant, completed }
}

/**
 * The most recent completed human/assistant exchanges in a session log
 * (oldest → newest, at most `maxTurns`).
 */
export function pickRecentExchanges(events, maxTurns = 5) {
  const limit = Math.max(1, Math.min(40, Math.round(Number(maxTurns) || 5)))
  const list = []
  let user = ''
  let assistant = ''
  let hasHuman = false
  for (const ev of Array.isArray(events) ? events : []) {
    if (!ev || typeof ev.type !== 'string') continue
    if (ev.type === 'turn/start') {
      user = ''
      assistant = ''
      hasHuman = false
    } else if (ev.type === 'user/message') {
      const data = ev.data
      if (data && data.source && data.source.kind === 'user') {
        const text = extractText(data.content)
        if (text) {
          user = text
          assistant = ''
          hasHuman = true
        }
      }
    } else if (ev.type === 'assistant/message') {
      const text = extractText(ev.data?.message?.content)
      if (text) assistant = text
    } else if (ev.type === 'turn/end') {
      if (ev.data?.reason?.kind === 'completed' && hasHuman && user && assistant) {
        list.push(compactExchange({ user, assistant, provenance: 'unknown' }))
        if (list.length > limit) list.shift()
      }
      user = ''
      assistant = ''
      hasHuman = false
    }
  }
  return list
}

/**
 * The last model selection recorded in a session log.
 */
export function pickSessionModel(events) {
  let model = null
  for (const ev of Array.isArray(events) ? events : []) {
    if (ev?.type === 'model/selection') model = sessionRoute(ev.data)
    if (ev?.type === 'request/header') model = sessionRoute(ev.data?.header?.config)
  }
  return model
}

/** Per-exchange stored text ceiling (chars). Input budgets are <= 20k, so 16k per side is ample. */
export const STORED_EXCHANGE_CHARS = 16000
/** Total stored user+assistant characters per session so 40 long turns cannot grow unbounded. */
export const STORED_SESSION_CHARS = 160000

/** Bound an exchange's stored text (and provenance segment copies) without losing head/tail. */
export function compactExchange(exchange, fieldLimit = STORED_EXCHANGE_CHARS) {
  if (!exchange || typeof exchange !== 'object') return { user: '', assistant: '', provenance: 'unknown' }
  const user = excerpt(String(exchange.user || ''), fieldLimit)
  const assistant = excerpt(String(exchange.assistant || ''), fieldLimit)
  const copy = { ...exchange, user, assistant }
  const detail = exchange.provenanceDetail
  if (detail && Array.isArray(detail.segments)) {
    const share = Math.max(200, Math.floor(fieldLimit / Math.max(1, detail.segments.length)))
    copy.provenanceDetail = {
      ...detail,
      segments: detail.segments.map(s => ({ ...s, text: excerpt(String(s.text || ''), share) })),
    }
  }
  return copy
}

/** Drop oldest exchanges while the total stored characters exceed `maxChars` (keep at least the newest). */
export function trimExchangesToBudget(list, maxChars = STORED_SESSION_CHARS) {
  let total = list.reduce((sum, ex) => sum + countChars(ex?.user) + countChars(ex?.assistant), 0)
  let start = 0
  while (start < list.length - 1 && total > maxChars) {
    total -= countChars(list[start]?.user) + countChars(list[start]?.assistant)
    start += 1
  }
  return start > 0 ? list.slice(start) : list
}

/** Clamp a user-supplied context-round count to the supported range. */
export function clampContextTurns(value, fallback = CONTEXT_TURNS_DEFAULT) {
  const n = Number(value)
  return Number.isInteger(n) && n >= CONTEXT_TURNS_MIN && n <= CONTEXT_TURNS_MAX ? n : fallback
}

/** Strict validation for API bodies: only a real integer in range is accepted. */
export function isValidContextTurns(value) {
  return Number.isInteger(value) && value >= CONTEXT_TURNS_MIN && value <= CONTEXT_TURNS_MAX
}
