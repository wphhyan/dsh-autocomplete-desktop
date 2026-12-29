// One host serves all windows. Once a session has been private, the immutable
// history can no longer be replayed safely, even after live prediction resumes.
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const MAX_SESSIONS = 10000
const MAX_BYTES = 1024 * 1024
const sha256 = value => createHash('sha256').update(value).digest('hex')

function sessionKey(sid) {
  // Unpaired surrogates would become the same replacement character in UTF-8.
  if (typeof sid !== 'string' || sid.length > 4096 || !sid.trim() ||
      /[\u0000-\u001f\u007f\ud800-\udfff]/u.test(sid)) return null
  return sha256(sid)
}

function readFile(file) {
  if (!path.isAbsolute(file)) throw new Error('invalid privacy path')
  const stat = fs.lstatSync(file, { throwIfNoEntry: false })
  if (!stat) return null
  if (!stat.isFile() || stat.size > MAX_BYTES) throw new Error('invalid privacy file')
  return fs.readFileSync(file, 'utf8')
}

function parse(raw) {
  const data = JSON.parse(raw)
  if (data?.version !== 1 || !Array.isArray(data.sessions) || data.sessions.length > MAX_SESSIONS ||
      Object.keys(data).length !== 3 || data.checksum !== sha256(JSON.stringify(data.sessions))) {
    throw new Error('invalid privacy data')
  }
  const entries = new Map()
  for (const row of data.sessions) {
    if (!Array.isArray(row) || row.length !== 2) throw new Error('invalid privacy row')
    const [key, status] = row
    if (typeof key !== 'string' || !/^[0-9a-f]{64}$/.test(key) || entries.has(key) ||
        (status !== 'active' && status !== 'excluded')) throw new Error('invalid privacy entry')
    entries.set(key, status)
  }
  return entries
}

function persist(file, raw) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = file + '.tmp-' + randomUUID()
  const fd = fs.openSync(tmp, 'wx', 0o600)
  try {
    try {
      fs.writeFileSync(fd, raw)
      fs.fsyncSync(fd)
    } finally {
      fs.closeSync(fd)
    }
    fs.renameSync(tmp, file)
  } catch (err) {
    try { fs.unlinkSync(tmp) } catch { /* best effort */ }
    throw err
  }
}

export function createPrivateSessions({ file, warn = () => {} }) {
  const persistent = file !== false
  let entries = new Map()
  let original = null
  let readError = null
  let lastSaveError = null

  // Fail closed for this host lifetime. Do not quietly drop an exclusion
  // because a corrupt file was deleted, repaired or swapped by another writer.
  function block() {
    readError = 'PRIVACY_READ_FAILED'
    warn('privacy state unreadable or changed; predictions blocked until restart', { code: readError })
    return false
  }
  if (persistent) {
    try {
      original = readFile(file)
      if (original !== null) entries = parse(original)
    } catch { block() }
  }

  function setPrivate(sid, enabled) {
    const key = sessionKey(sid)
    if (!key || typeof enabled !== 'boolean' || readError) return false
    const status = enabled ? 'active' : 'excluded'
    const current = entries.get(key)
    // A temporary private session may have been entered after a failed save.
    // An explicit exit must persist an exclusion even if no row exists yet.
    if (persistent) {
      try {
        if (readFile(file) !== original) return block()
      } catch { return block() }
    }
    if (current === status) {
      lastSaveError = null
      return true
    }
    // Never evict a previous exclusion to accommodate a new session.
    if (!current && entries.size >= MAX_SESSIONS) {
      lastSaveError = 'PRIVACY_LIMIT'
      return false
    }
    if (persistent) {
      const sessions = Array.from(new Map(entries).set(key, status))
      // Detect accidental edits that would otherwise still be valid JSON.
      const raw = JSON.stringify({ version: 1, sessions, checksum: sha256(JSON.stringify(sessions)) })
      try {
        persist(file, raw)
      } catch {
        lastSaveError = 'PRIVACY_WRITE_FAILED'
        warn('could not persist private sessions', { code: lastSaveError })
        return false
      }
      original = raw
    }
    entries.set(key, status)
    lastSaveError = null
    return true
  }

  return {
    isPrivate(sid) {
      const key = sessionKey(sid)
      return Boolean(readError || !key || entries.get(key) === 'active')
    },
    excludesHistory(sid) {
      const key = sessionKey(sid)
      return Boolean(readError || !key || entries.has(key))
    },
    setPrivate,
    get persistent() { return persistent },
    get readError() { return readError },
    get lastSaveError() { return lastSaveError },
  }
}
