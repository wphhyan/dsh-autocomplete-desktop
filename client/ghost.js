// Routing prefixes are valid; never show absolute paths, URLs or traversal segments.
export function modelLabel(route) {
  const valid = id => typeof id === 'string' && id.length <= 120 && !/^[A-Za-z]:\//.test(id) &&
    id.split('/').every(part => /^[\p{L}\p{N}_@][\p{L}\p{N}._@:+-]*$/u.test(part))
  return valid(route?.provider) && valid(route?.model) ? route.provider + '/' + route.model : ''
}

export function readComposerText(el) {
  if (!el) return ''
  if (typeof el.value === 'string') return el.value
  if (typeof el.textContent === 'string') return el.textContent.replace(/[\r\n\u200B]/g, '')
  return ''
}

export function isComposerEmpty(el) {
  if (!el) return true
  return readComposerText(el) === ''
}

export function nextSuggestionChunk(fullText, currentDraft) {
  const full = String(fullText || '')
  const draft = String(currentDraft || '').replace(/\u00A0/g, ' ')
  if (!full || !draft || draft.length >= full.length || !full.startsWith(draft)) return ''
  return firstSuggestionChunk(full.slice(draft.length))
}

function isCaretAtEnd(el) {
  if (!el) return false
  if (typeof el.value === 'string') {
    if (typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
      return el.selectionStart === el.value.length && el.selectionEnd === el.value.length
    }
    return true
  }
  if (typeof window !== 'undefined' && typeof window.getSelection === 'function') {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0) {
      if (!sel.isCollapsed) return false
      if (typeof el.contains === 'function' && el.contains(sel.focusNode) && typeof document !== 'undefined' && typeof document.createRange === 'function') {
        const range = document.createRange()
        range.selectNodeContents(el)
        range.setStart(sel.focusNode, sel.focusOffset)
        return range.toString().replace(/[\r\n\u200B]/g, '') === ''
      }
    }
  }
  return true
}

export function shorten(text, max = 96) {
  const chars = Array.from(String(text || '').replace(/\s+/g, ' ').trim())
  return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : chars.join('')
}

export function firstSuggestionChunk(text) {
  const s = String(text || '')
  const leading = s.match(/^\s+/)?.[0] || ''
  const body = s.slice(leading.length)
  const chars = Array.from(body)
  if (chars.length <= 6) return s
  if (/^[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/.test(body)) {
    const limit = Math.min(13, chars.length - 2)
    for (let i = 2; i <= limit; i += 1) {
      if (/[，,；;：:、！？!?]/.test(chars[i])) {
        const end = chars[i + 1] === ' ' ? i + 2 : i + 1
        return leading + chars.slice(0, end).join('')
      }
    }
    let cut = Math.min(8, Math.max(4, Math.ceil(chars.length / 2)))
    const isIdent = ch => ch !== undefined && /[A-Za-z0-9._/-]/.test(ch)
    if (isIdent(chars[cut - 1]) && isIdent(chars[cut])) {
      let forward = cut
      while (forward < chars.length && isIdent(chars[forward])) forward += 1
      if (forward < chars.length && forward <= cut + 16) {
        cut = chars[forward] === ' ' ? forward + 1 : forward
      } else {
        let back = cut
        while (back > 0 && isIdent(chars[back - 1])) back -= 1
        if (back >= 2) cut = back
      }
    }
    return leading + chars.slice(0, cut).join('')
  }
  const m = body.match(/^(.{4,32}?[,;:!?](?:\s+|$))/)
  if (m && m[1].length < body.length) return leading + m[1]
  const tokens = body.match(/\S+\s*/g) || [body]
  if (tokens.length <= 2) return s
  return leading + tokens.slice(0, Math.min(4, Math.max(2, Math.ceil(tokens.length / 2)))).join('')
}

export function createGhostController({
  React, API, MAX_AGE_MS, warn, useSugRevision,
  getRuntime, getEnabled, getPrefs, getSettingsEpoch, isPrivacyActive, notifySug,
}) {
  const h = React.createElement
  const { useEffect, useRef } = React
  const dismissed = new Map()          // latest rejected suggestion id for each session
  const suggestions = new Map()        // sessionId -> { actual, id, epoch, text, expiresAt }
  const generatingSessions = new Set() // sessionIds currently generating on Host
  const issues = new Map()             // sessionId -> { id, epoch, message }
  const mutedIssues = new Map()        // sessionId -> dismissed error ID, or safe message for older hosts
  const ghostRegistrations = new Map() // sessionId -> { epoch, dispose } from ctx.slots.register
  const ghostDom = new Map()           // sessionId -> { root, actions }
  const insertions = new WeakMap()     // editor element -> latest accepted receipt metadata
  const progressive = new WeakMap()    // editor element -> active multi-step partial accept state
  const sessionGens = new Map()        // sessionId -> invalidation counter
  let clearSeq = 0
  let ghostActive = false              // conversation.input.placeholder declaration currently alive
  let ghostEpoch = 0                   // increments per declaration lifetime

  function setGenerating(sid, busy) {
    if (!sid) return
    const had = generatingSessions.has(sid)
    if (Boolean(busy) === had) return
    if (busy) generatingSessions.add(sid)
    else generatingSessions.delete(sid)
    notifySug()
  }

  function disposeGhost(sid) {
    const entry = ghostRegistrations.get(sid)
    if (!entry) return
    ghostRegistrations.delete(sid)
    try { entry.dispose() } catch { /* ignore */ }
  }

  function disposeAllGhosts(epoch = null) {
    for (const [sid, entry] of [...ghostRegistrations]) {
      if (epoch !== null && entry.epoch !== epoch) continue
      ghostRegistrations.delete(sid)
      try { entry.dispose() } catch { /* ignore */ }
    }
  }

  // Reconcile placeholder registrations with sessions that currently have
  // something to show. Registrations exist only while the slot declaration
  // is alive (ghostActive, managed via ctx.slots.inject); when the declaration
  // collapses and returns, still-needed sessions are registered again.
  function syncGhosts() {
    const wanted = new Set([...suggestions.keys(), ...issues.keys()])
    for (const sid of [...ghostRegistrations.keys()]) {
      if (!wanted.has(sid)) disposeGhost(sid)
    }
    const ctx = getRuntime().ctx
    if (!ctx || !ghostActive) return
    for (const sid of wanted) {
      if (ghostRegistrations.has(sid)) continue
      const select = (owner) => (owner && owner.sessionId === sid ? { sessionId: sid } : null)
      try {
        const dispose = ctx.slots.register({ name: 'conversation.input.placeholder', priority: -10, select }, GhostText)
        ghostRegistrations.set(sid, { epoch: ghostEpoch, dispose })
      } catch {
        warn('placeholder registration failed')
      }
    }
  }

  function updateSuggestion(sid, next) {
    if (!sid || !getEnabled()) return
    const prev = suggestions.get(sid)
    if (next && typeof next.text === 'string' && next.text.trim()) {
      if (dismissed.has(sid) && dismissed.get(sid) === next.id) return
      dismissed.delete(sid)
      const expiresAt = Date.now() + MAX_AGE_MS
      if (prev && prev.id === next.id && prev.text === next.text) {
        prev.expiresAt = expiresAt
        return
      }
      const actual = modelLabel(next.resolved)
      suggestions.set(sid, { actual, id: next.id, epoch: getSettingsEpoch(), text: next.text, expiresAt })
    } else {
      if (!prev) return
      suggestions.delete(sid)
    }
    notifySug()
    syncGhosts()
  }

  function updateIssue(sid, message, errorId) {
    if (!sid || !getEnabled()) return
    const text = typeof message === 'string' ? message.trim() : ''
    const prev = issues.get(sid)
    if (!text) {
      if (!prev) return
      issues.delete(sid)
      notifySug()
      syncGhosts()
      return
    }
    const id = Number.isSafeInteger(errorId) && errorId > 0 ? errorId : null
    if (mutedIssues.get(sid) === (id ?? text)) return
    mutedIssues.delete(sid)
    if (prev && prev.id === id && prev.message === text) return
    issues.set(sid, { id, epoch: getSettingsEpoch(), message: text })
    notifySug()
    syncGhosts()
  }

  function clearSessionPreview(sid) {
    sessionGens.set(sid, (sessionGens.get(sid) || 0) + 1)
    updateSuggestion(sid, null)
    updateIssue(sid, null)
    setGenerating(sid, false)
    mutedIssues.delete(sid)
  }

  function clearLocalSuggestions() {
    clearSeq += 1
    dismissed.clear()
    suggestions.clear()
    generatingSessions.clear()
    issues.clear()
    mutedIssues.clear()
    ghostDom.clear()
    syncGhosts()
    notifySug()
  }

  function dismissSuggestion(sid) {
    sessionGens.set(sid, (sessionGens.get(sid) || 0) + 1)
    const current = suggestions.get(sid)
    const issue = issues.get(sid)
    if (current) dismissed.set(sid, current.id)
    if (issue) mutedIssues.set(sid, issue.id ?? issue.message)
    updateSuggestion(sid, null)
    updateIssue(sid, null)
    // A dismissal without an ID can withdraw a newer suggestion on an older host.
    if (!current && !issue?.id) return
    const target = current ? { id: current.id, epoch: current.epoch } : { errorId: issue.id, epoch: issue.epoch }
    try {
      fetch(API + '/dismiss', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sid, ...target }),
        keepalive: true,
      }).catch(() => {})
    } catch { /* ignore */ }
  }

  function retractIfEmpty(editor, target) {
    if (!target || insertions.get(editor) !== target || !isComposerEmpty(editor)) return
    insertions.delete(editor)
    progressive.delete(editor)
    if (target.epoch !== getSettingsEpoch() || isPrivacyActive(target.sessionId)) return
    fetch(API + '/provenance', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...target, kind: 'undo' }), keepalive: true,
    }).catch(() => {})
  }

  function acceptSuggestion(sid, editor, { partial = false } = {}) {
    const current = suggestions.get(sid)
    const dom = ghostDom.get(sid)
    if (!current || !dom || !dom.actions) return false
    if (Date.now() >= current.expiresAt) {
      updateSuggestion(sid, null)
      return false
    }
    const insertedText = partial ? firstSuggestionChunk(current.text) : current.text
    try {
      const actions = dom.actions
      if (actions.captureInsertion && actions.insertText) {
        const span = actions.captureInsertion()
        if (!actions.insertText(insertedText, span)) return false
      } else {
        actions.setDraft(insertedText)
      }
    } catch {
      warn('insert failed')
      return false
    }
    const receipt = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2)
    const target = { sessionId: sid, suggestionId: current.id, epoch: current.epoch, receipt }
    insertions.set(editor, target)
    if (partial && insertedText.length < current.text.length) {
      progressive.set(editor, {
        sessionId: sid, suggestionId: current.id, epoch: current.epoch,
        clearSeq, sessionGen: sessionGens.get(sid) || 0,
        fullText: current.text, actions: dom.actions,
      })
    } else {
      progressive.delete(editor)
    }
    try {
      fetch(API + '/provenance', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...target, kind: 'accept', text: current.text }),
        keepalive: true,
      }).catch(() => {})
    } catch { /* ignore */ }
    return true
  }

  function continuePartialAccept(editor) {
    const prog = progressive.get(editor)
    const ins = insertions.get(editor)
    if (!prog || !ins || ins.sessionId !== prog.sessionId || ins.suggestionId !== prog.suggestionId) return false
    if (!getEnabled() || isPrivacyActive(prog.sessionId) || prog.epoch !== getSettingsEpoch() ||
        prog.clearSeq !== clearSeq || prog.sessionGen !== (sessionGens.get(prog.sessionId) || 0)) {
      progressive.delete(editor)
      return false
    }
    const activeSug = suggestions.get(prog.sessionId)
    if ((activeSug && activeSug.id !== prog.suggestionId) || dismissed.get(prog.sessionId) === prog.suggestionId) {
      progressive.delete(editor)
      return false
    }
    if (isComposerEmpty(editor) || !isCaretAtEnd(editor)) return false
    const draft = readComposerText(editor)
    const normalizedDraft = draft.replace(/\u00A0/g, ' ')
    const chunk = nextSuggestionChunk(prog.fullText, draft)
    if (!chunk) {
      if (normalizedDraft === prog.fullText) progressive.delete(editor)
      return false
    }
    try {
      const actions = prog.actions
      if (actions?.captureInsertion && actions?.insertText) {
        const span = actions.captureInsertion()
        if (!actions.insertText(chunk, span)) return false
      } else if (actions?.setDraft) {
        actions.setDraft(draft + chunk)
      } else {
        return false
      }
    } catch {
      warn('insert failed')
      return false
    }
    if (normalizedDraft + chunk === prog.fullText) progressive.delete(editor)
    return true
  }

  function GhostText(props) {
    useSugRevision()
    const sid = props.matched?.sessionId || props.sessionId
    const entry = sid ? suggestions.get(sid) : null
    const issue = sid ? issues.get(sid) : null
    const ref = useRef(null)

    useEffect(() => {
      if (!sid) return undefined
      const el = ref.current
      if (!el) return undefined
      let node = el
      let root = null
      for (let i = 0; i < 10 && node; i += 1) {
        if (typeof node.querySelector === 'function' && node.querySelector('[contenteditable="true"], textarea')) { root = node; break }
        node = node.parentElement
      }
      if (!root) return undefined
      ghostDom.set(sid, { root, actions: props.inputActions })
      const report = () => {
        if (!entry || document.hidden || !el.isConnected || !el.getClientRects().length) return
        fetch(API + '/shown', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: sid, id: entry.id, epoch: entry.epoch }),
        }).catch(() => {})
      }
      report()
      document.addEventListener?.('visibilitychange', report)
      return () => {
        document.removeEventListener?.('visibilitychange', report)
        const cur = ghostDom.get(sid)
        if (cur && cur.root === root) ghostDom.delete(sid)
      }
    }, [sid, props.inputActions, entry?.id, entry?.epoch, Boolean(issue)])

    if (entry) {
      const tr = getRuntime().t
      return h('span', { ref, className: 'dsh-ca-ghost', title: tr ? tr('ghostHint') : undefined },
        entry.text,
        h('kbd', { key: 'tab-hint', className: 'dsh-ca-tab-hint', 'aria-hidden': true }, 'Tab'),
      )
    }
    if (!issue) return null
    const tr = getRuntime().t
    const prefix = tr ? tr('errorPrefix') : '⚠ 自动补全暂不可用：'
    return h('span', {
      ref, className: 'dsh-ca-ghost dsh-ca-issue', title: issue.message,
      style: { color: 'var(--dsw-alias-state-error-primary, #c0392b)', opacity: 1 },
    }, prefix + shorten(issue.message))
  }

  function attachPlaceholderSlot(ctx) {
    ctx.slots.inject('conversation.input.placeholder', () => {
      ghostActive = true
      const epoch = ++ghostEpoch
      syncGhosts()
      return () => {
        disposeAllGhosts(epoch)
        if (ghostEpoch === epoch) ghostActive = false
      }
    })
  }

  function attachKeyboardHandlers(ctx) {
    ctx.effect(() => {
      const onEdit = event => {
        const editor = event.target?.closest?.('[contenteditable="true"], textarea') || event.target
        if (!insertions.has(editor) || event.isComposing) return
        if (event.inputType === 'historyUndo' || event.inputType?.startsWith('delete')) {
          retractIfEmpty(editor, insertions.get(editor))
        }
      }
      const onKey = (event) => {
        if (!event || event.defaultPrevented || event.isComposing) return
        const active = document.activeElement
        const insertion = insertions.get(active)
        if (insertion && (event.key === 'Backspace' || event.key === 'Delete' ||
            ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key?.toLowerCase() === 'z'))) {
          // DSH's own undo handler can replace content without an input event.
          setTimeout(() => retractIfEmpty(active, insertion), 0)
        }
        const isPartialRight = event.key === 'ArrowRight' && !event.shiftKey && (event.ctrlKey || event.metaKey || event.altKey)
        if (isPartialRight) {
          if (!active || (active.matches && !active.matches('[contenteditable="true"], textarea'))) return
          if (!isComposerEmpty(active)) {
            if (!continuePartialAccept(active)) return
            event.preventDefault()
            event.stopPropagation()
            if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
            return
          }
          let sid = null
          for (const [id, entry] of ghostDom) {
            if (entry.root && entry.root.contains(active)) { sid = id; break }
          }
          if (!sid || !suggestions.has(sid)) return
          if (!acceptSuggestion(sid, active, { partial: true })) return
          event.preventDefault()
          event.stopPropagation()
          if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
          return
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return
        if (event.key !== 'Tab' && event.key !== 'Escape') return
        if (event.key === 'Tab' && event.shiftKey) return
        if (!active || (active.matches && !active.matches('[contenteditable="true"], textarea'))) return
        let sid = null
        for (const [id, entry] of ghostDom) {
          if (entry.root && entry.root.contains(active)) { sid = id; break }
        }
        if (!sid) return
        const hasSug = suggestions.has(sid)
        const hasIssue = issues.has(sid)
        if (!hasSug && !hasIssue) return
        if (event.key === 'Tab') {
          if (!hasSug || !isComposerEmpty(active)) return
          if (!acceptSuggestion(sid, active)) return
          event.preventDefault()
          event.stopPropagation()
          if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
        } else {
          // Esc is optional: users who prefer Codex semantics can leave
          // Esc to DSH and let the suggestion live until this turn is sent.
          if (!getPrefs().escDismiss) return
          if (insertion?.sessionId === sid && insertion.suggestionId === suggestions.get(sid)?.id) {
            retractIfEmpty(active, insertion)
          }
          event.preventDefault()
          event.stopPropagation()
          if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
          dismissSuggestion(sid)
        }
      }
      window.addEventListener('keydown', onKey, true)
      window.addEventListener('input', onEdit, true)
      return () => {
        window.removeEventListener('keydown', onKey, true)
        window.removeEventListener('input', onEdit, true)
      }
    })
  }

  function resetState() {
    disposeAllGhosts()
    ghostActive = false
    clearLocalSuggestions()
  }

  return {
    suggestions, generatingSessions, issues, mutedIssues,
    setGenerating, updateSuggestion, updateIssue, clearSessionPreview,
    clearLocalSuggestions, dismissSuggestion, acceptSuggestion, retractIfEmpty,
    attachPlaceholderSlot, attachKeyboardHandlers, resetState,
  }
}
