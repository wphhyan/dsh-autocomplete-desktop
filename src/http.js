// Only retain a change key and a host-scoped validator. No response bodies
// are put in the HTTP cache or shared across host restarts.
export function conditionalJson(epoch, resource) {
  let previous
  let revision = 0
  return (req, res, key, build) => {
    const current = JSON.stringify(key)
    if (current !== previous) {
      previous = current
      revision++
    }
    const etag = 'W/"' + epoch + '-' + resource + '-' + revision + '"'
    if (req.headers?.['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      return res.end()
    }
    sendJson(res, 200, build(), etag)
  }
}

export function sendJson(res, code, payload, etag) {
  const body = JSON.stringify(payload)
  res.writeHead(code, {
    ...(etag ? { ETag: etag } : {}),
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(body)
}

class InvalidBody extends Error {}

export function readJsonBody(req, limit = 65536) {
  return new Promise((resolveBody, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    req.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > limit) {
        settled = true
        chunks.length = 0
        // Already-attached 'data' handler ignores further chunks once settled,
        // so the stream keeps draining without buffering into memory.
        reject(new InvalidBody('BODY_TOO_LARGE'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      const raw = Buffer.concat(chunks).toString('utf8').trim()
      if (!raw) return resolveBody({})
      try { resolveBody(JSON.parse(raw)) } catch { reject(new InvalidBody('INVALID_JSON')) }
    })
    req.on('error', (e) => { if (!settled) { settled = true; reject(e) } })
    req.on('close', () => { if (!settled) { settled = true; reject(new InvalidBody('INVALID_JSON')) } })
  })
}

// Write endpoints accept same-origin browser requests and JSON bodies only.
// Browsers send Origin/Sec-Fetch-Site on POST, blocking cross-site CSRF attempts
// whose CORS preflight would fail. Non-browser callers with no Origin still work.
function checkWriteRequest(req, res) {
  const headers = req.headers || {}
  if (String(headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') {
    sendJson(res, 403, { ok: false, error: 'FORBIDDEN_ORIGIN' })
    return false
  }
  const origin = headers.origin
  if (typeof origin === 'string' && origin) {
    if (!origin.startsWith('dsh-app://')) {
      let parsedHost = ''
      try { parsedHost = new URL(origin).host.toLowerCase() } catch { /* invalid origin */ }
      if (!parsedHost || parsedHost !== String(headers.host || '').toLowerCase()) {
        sendJson(res, 403, { ok: false, error: 'FORBIDDEN_ORIGIN' })
        return false
      }
    }
  }
  const contentType = String(headers['content-type'] || '').split(';')[0].trim().toLowerCase()
  if (contentType && contentType !== 'application/json') {
    sendJson(res, 415, { ok: false, error: 'UNSUPPORTED_MEDIA_TYPE' })
    return false
  }
  return true
}

export function createRouter(webServer, disposers) {
  return (method, routePath, fn) => {
    const allowed = Array.isArray(method) ? method : [method]
    disposers.push(webServer.register({
      kind: 'exact',
      path: routePath,
      async handler(req, res) {
        try {
          const m = String(req.method || '').toUpperCase()
          if (!allowed.includes(m)) {
            sendJson(res, 405, { ok: false, error: 'method not allowed' })
            return
          }
          if (m !== 'GET' && m !== 'HEAD' && !checkWriteRequest(req, res)) return
          await fn(req, res, m)
        } catch (e) {
          if (res.headersSent) return res.end()
          if (e instanceof InvalidBody) {
            sendJson(res, e.message === 'BODY_TOO_LARGE' ? 413 : 400, { ok: false, error: e.message })
            return
          }
          sendJson(res, 500, { ok: false, error: 'INTERNAL_ERROR' })
        }
      },
    }))
  }
}
