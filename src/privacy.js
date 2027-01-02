/**
 * Local credential redaction before transcript text is sent to a helper model.
 * Display-layer secret masking in the host UI does not change raw session
 * events, so pasted keys/tokens in history must be masked here. Pure JS.
 */

const REPLACEMENT = '[REDACTED]'

const PEM_BLOCK = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----/g
const PEM_UNCLOSED = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*$/g
const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g
const PREFIXED_TOKENS = [
  /\bsk-(?:proj-|ant-|or-)?[A-Za-z0-9_-]{16,}\b/g,
  /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bglpat-[A-Za-z0-9_-]{15,}\b/g,
  /\bnpm_[A-Za-z0-9]{20,}\b/g,
  /\bhf_[A-Za-z0-9]{20,}\b/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAIza[0-9A-Za-z_-]{35}\b/g,
]
const URI_CREDENTIALS = /(\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|https?|ssh|sftp|ftp):\/\/[^:\s/@]*:)(?!\[REDACTED\])[^\s/'"<>\[\],;]{4,}(@)/gi
const BEARER = /(\bBearer\s+)(?!\[REDACTED\])[A-Za-z0-9._~+/=-]{16,}/gi
const AUTH_BASIC = /(\bAuthorization\s*:\s*Basic\s+)(?!\[REDACTED\])[A-Za-z0-9+/=]{8,}/gi
const COOKIE_HEADER = /\b(?:Set-)?Cookie\s*:[^\n]*/gi
const COOKIE_ITEM_SECRET = /((?:^|[:;]\s*)[^=\n;]*(?:session|token|auth|sid|jwt)[^=\n;]*=\s*)(?!\[REDACTED\])[^\s;,'"]{8,}/gi
const KEY_VALUE_DQUOTED_STRICT = /((?:\b[A-Za-z0-9_]*(?:[A-Za-z0-9_]+[_-](?:token|secret)|signing[_-]?key|encryption[_-]?key|master[_-]?key|api[_-]?key|apikey|access[_-]?token|auth[_-]?token|secret[_-]?key|access[_-]?key|client[_-]?secret|private[_-]?key|refresh[_-]?token|session[_-]?token|passphrase|password|passwd|pwd)\b|(?:密码|密钥|口令|令牌))["']?\s*[:=：]\s*)"(?!\[REDACTED\])((?:\\[^\n]|[^"\\\n]){8,})"/gi
const KEY_VALUE_SQUOTED_STRICT = /((?:\b[A-Za-z0-9_]*(?:[A-Za-z0-9_]+[_-](?:token|secret)|signing[_-]?key|encryption[_-]?key|master[_-]?key|api[_-]?key|apikey|access[_-]?token|auth[_-]?token|secret[_-]?key|access[_-]?key|client[_-]?secret|private[_-]?key|refresh[_-]?token|session[_-]?token|passphrase|password|passwd|pwd)\b|(?:密码|密钥|口令|令牌))["']?\s*[:=：]\s*)'(?!\[REDACTED\])((?:\\[^\n]|[^'\\\n]){8,})'/gi
const KEY_VALUE_STRICT_EN = /(\b[A-Za-z0-9_]*(?:[A-Za-z0-9_]+[_-](?:token|secret)|signing[_-]?key|encryption[_-]?key|master[_-]?key|api[_-]?key|apikey|access[_-]?token|auth[_-]?token|secret[_-]?key|access[_-]?key|client[_-]?secret|private[_-]?key|refresh[_-]?token|session[_-]?token|passphrase|password|passwd|pwd)\b["']?\s*[:=：]\s*)(?!\[REDACTED\])(?![^\s"',;]*=>)(?![A-Za-z_$][A-Za-z0-9_$.]*\((?:[A-Za-z_$][A-Za-z0-9_$.]*(?:\s*,\s*[A-Za-z_$][A-Za-z0-9_$.]*)*)?\)(?:[\s"',;]|$))[^\s"',;]{8,}/gi
const KEY_VALUE_STRICT_ZH = /((?:密码|密钥|口令|令牌)["']?\s*[:=：]\s*)(?!\[REDACTED\])(?!(?:请|不要|切勿|建议|需要|必须|应该|注意))(?![^\s"',;]*=>)(?![A-Za-z_$][A-Za-z0-9_$.]*\((?:[A-Za-z_$][A-Za-z0-9_$.]*(?:\s*,\s*[A-Za-z_$][A-Za-z0-9_$.]*)*)?\)(?:[\s"',;]|$))[^\s"',;]{8,}/gi
const KEY_VALUE_DQUOTED_GENERIC = /(\b(?:token|secret)\b["']?\s*[:=：]\s*)"(?!\[REDACTED\])((?:\\[^\n]|[^"\\\n]){12,})"/gi
const KEY_VALUE_SQUOTED_GENERIC = /(\b(?:token|secret)\b["']?\s*[:=：]\s*)'(?!\[REDACTED\])((?:\\[^\n]|[^'\\\n]){12,})'/gi
const KEY_VALUE_GENERIC = /(\b(?:token|secret)\b["']?\s*[:=：]\s*)(?!\[REDACTED\])(?![^\s"',;]*=>)(?![A-Za-z_$][A-Za-z0-9_$.]*\((?:[A-Za-z_$][A-Za-z0-9_$.]*(?:\s*,\s*[A-Za-z_$][A-Za-z0-9_$.]*)*)?\)(?:[\s"',;]|$))[^\s"',;]{12,}/gi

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
  mask(PEM_UNCLOSED, REPLACEMENT)
  mask(JWT, REPLACEMENT)
  for (const re of PREFIXED_TOKENS) mask(re, REPLACEMENT)
  mask(URI_CREDENTIALS, (_m, p1, p2) => `${p1}${REPLACEMENT}${p2}`)
  mask(BEARER, (_m, p1) => `${p1}${REPLACEMENT}`)
  mask(AUTH_BASIC, (_m, p1) => `${p1}${REPLACEMENT}`)
  s = s.replace(COOKIE_HEADER, (header) =>
    header.replace(COOKIE_ITEM_SECRET, (_m, p1) => {
      count += 1
      return `${p1}${REPLACEMENT}`
    }),
  )
  mask(KEY_VALUE_DQUOTED_STRICT, (_m, p1) => `${p1}"${REPLACEMENT}"`)
  mask(KEY_VALUE_SQUOTED_STRICT, (_m, p1) => `${p1}'${REPLACEMENT}'`)
  mask(KEY_VALUE_STRICT_EN, (_m, p1) => `${p1}${REPLACEMENT}`)
  mask(KEY_VALUE_STRICT_ZH, (_m, p1) => `${p1}${REPLACEMENT}`)
  mask(KEY_VALUE_DQUOTED_GENERIC, (_m, p1) => `${p1}"${REPLACEMENT}"`)
  mask(KEY_VALUE_SQUOTED_GENERIC, (_m, p1) => `${p1}'${REPLACEMENT}'`)
  mask(KEY_VALUE_GENERIC, (_m, p1) => `${p1}${REPLACEMENT}`)
  return { text: s, count }
}

export function redactSecrets(text) {
  return redactSecretsWithCount(text).text
}
