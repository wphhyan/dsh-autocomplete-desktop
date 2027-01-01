/**
 * Local credential redaction before transcript text is sent to a helper model.
 * Display-layer secret masking in the host UI does not change raw session
 * events, so pasted keys/tokens in history must be masked here. Pure JS.
 */

const REPLACEMENT = '[REDACTED]'

const PEM_BLOCK = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g
const PEM_ONE_LINE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[^\n]*/g
const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g
const PREFIXED_TOKENS = [
  /\bsk-(?:proj-|ant-|or-)?[A-Za-z0-9_-]{16,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bglpat-[A-Za-z0-9_-]{15,}\b/g,
  /\bnpm_[A-Za-z0-9]{20,}\b/g,
  /\bhf_[A-Za-z0-9]{20,}\b/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAIza[0-9A-Za-z_-]{35}\b/g,
]
const URI_CREDENTIALS = /(\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|https?):\/\/[^:\s/@]*:)[^\s/@]{6,}(@)/gi
const BEARER = /(\bBearer\s+)[A-Za-z0-9._~+/=-]{16,}/gi
const KEY_VALUE = /(\b(?:api[_-]?key|apikey|access[_-]?token|auth[_-]?token|secret[_-]?key|client[_-]?secret|password|passwd)\b"?\s*[:=]\s*["']?)[^\s"',;]{12,}/gi

export function redactSecretsWithCount(text) {
  let s = String(text ?? '')
  if (!s) return { text: '', count: 0 }
  let count = 0
  const mask = (re, repl) => {
    s = s.replace(re, (...args) => {
      count += 1
      return typeof repl === 'function' ? repl(...args) : repl
    })
  }
  mask(PEM_BLOCK, REPLACEMENT)
  mask(PEM_ONE_LINE, REPLACEMENT)
  mask(JWT, REPLACEMENT)
  for (const re of PREFIXED_TOKENS) mask(re, REPLACEMENT)
  mask(URI_CREDENTIALS, (_m, p1, p2) => `${p1}${REPLACEMENT}${p2}`)
  mask(BEARER, (_m, p1) => `${p1}${REPLACEMENT}`)
  mask(KEY_VALUE, (_m, p1) => `${p1}${REPLACEMENT}`)
  return { text: s, count }
}

export function redactSecrets(text) {
  return redactSecretsWithCount(text).text
}
