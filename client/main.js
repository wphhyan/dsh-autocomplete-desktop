import { ZH, EN } from './locale.js'
import { CSS, SETTINGS_STYLE } from './styles.js'
import { subscribeSession } from './transport.js'
import { renderStats, buildSanitizedStatsExport } from './stats.js'
import { createGhostController, modelLabel, shorten } from './ghost.js'
import { makeSettings } from './settings.js'

/**
 * Client half of dsh-autocomplete-desktop.
 *
 * 1. conversation.input.left: toolbar toggle & privacy buttons.
 * 2. conversation.input.placeholder: per-session ghost suggestion & error hint.
 * 3. settings.section / plugins.bundle.config: shared settings & quality view.
 *
 * Zero runtime imports except `react` from the browser module table.
 */
window.__ModuleLoader__.load({
  id: 'dsh-autocomplete-desktop',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const useSyncExternalStore = React.useSyncExternalStore
    const { useEffect, useRef } = React

    const API = '/composer-autocomplete'
    // Fallback only: the host sends the authoritative list with /config.
    const REASONING_EFFORTS = ['auto', 'none', 'low', 'medium', 'high']
    const VARIANT_KEY_RE = /^turns=(\d+);memory=(on|off);prompt=([A-Za-z0-9._-]+)(?:;strategy=(fast|deep))?$/
    const ENABLED_KEY = 'dsh-composer-autocomplete:enabled'
    const PREFS_KEY = 'dsh-composer-autocomplete:prefs'
    const NS = 'composer-autocomplete'

    const STYLE_ID = 'dsh-ca-style'
    function mountSharedStyle() {
      if (typeof document === 'undefined' || !document.head || typeof document.createElement !== 'function') return () => {}
      let el = typeof document.getElementById === 'function' ? document.getElementById(STYLE_ID) : null
      let owned = false
      if (!el) {
        el = document.createElement('style')
        el.id = STYLE_ID
        el.textContent = CSS
        document.head.appendChild(el)
        owned = true
      }
      return () => {
        if (owned && el && el.parentNode) el.parentNode.removeChild(el)
      }
    }

    function IconAutocomplete() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 17, height: 17, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round', style: { display: 'block' },
      },
        h('path', { d: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' }),
        h('path', { d: 'M13 8H7' }),
        h('path', { d: 'M17 12H7' }),
      )
    }

    function SettingsIcon(props) {
      const size = (props && props.size) || 16
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round', style: { display: 'block' },
      },
        h('path', { d: 'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z' }),
        h('path', { d: 'M20 3v4' }),
        h('path', { d: 'M22 5h-4' }),
      )
    }

    // ---- shared client state -------------------------------------------------

    function readEnabled() {
      try { return window.localStorage.getItem(ENABLED_KEY) === '1' } catch { return false }
    }

    let enabled = readEnabled()
    let sugRevision = 0
    const MIGRATE_LEGACY_CONTEXT = false
    const CONTEXT_VERSION = 1
    const CONTEXT_TURNS_MIN = 1
    const CONTEXT_TURNS_MAX = 5
    const DEFAULT_TURNS = 3
    function normalizeTurns(value) {
      const n = Number(value)
      return Number.isInteger(n) && n >= CONTEXT_TURNS_MIN && n <= CONTEXT_TURNS_MAX ? n : DEFAULT_TURNS
    }
    function loadPrefs(migrate = false) {
      const defaults = { escDismiss: true, openSession: true, contextTurns: DEFAULT_TURNS, memory: true, contextVersion: CONTEXT_VERSION }
      let saved
      try {
        saved = JSON.parse(window.localStorage.getItem(PREFS_KEY))
      } catch { return defaults }
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return defaults
      const version = Number.isInteger(saved.contextVersion) ? saved.contextVersion : 0
      const upgrade = migrate && version < CONTEXT_VERSION
      const result = {
        escDismiss: typeof saved.escDismiss === 'boolean' ? saved.escDismiss : true,
        openSession: typeof saved.openSession === 'boolean' ? saved.openSession : true,
        contextTurns: upgrade ? DEFAULT_TURNS : normalizeTurns(saved.contextTurns),
        memory: upgrade || typeof saved.memory !== 'boolean' ? true : saved.memory,
        contextVersion: Math.max(version, CONTEXT_VERSION),
      }
      // One atomic write on first load only. Storage listeners never run the migration.
      if (upgrade) {
        try { window.localStorage.setItem(PREFS_KEY, JSON.stringify({ ...saved, ...result })) } catch { /* storage unavailable */ }
      }
      return result
    }
    let prefs = loadPrefs(MIGRATE_LEGACY_CONTEXT)
    const POLL_GENERATING_MS = 350
    const POLL_MS = 650
    const POLL_IDLE_MS = 2500
    const MAX_AGE_MS = 5000
    const RESET_CONFIRM_MS = 3000
    let settingsEpoch = ''
    let settingsRevision = -1
    let settingsGeneration = 0
    let writing = null
    const pendingSettings = new Map()
    const pausedSessions = new Set()
    const changingPause = new Set()
    const pauseErrors = new Set()
    const privacy = new Map()
    const changingPrivacy = new Set()
    const privacyErrors = new Set()
    const unconfirmedPrivacy = new Set()
    const privacyReaders = new Set()
    const PRIVACY_SIGNAL = 'dsh-composer-autocomplete:refresh-privacy'

    const pollOwners = new Map()
    const enabledListeners = new Set()
    const sugListeners = new Set()
    const prefsListeners = new Set()
    const statsListeners = new Set()
    const statsUiListeners = new Set()
    const configUiListeners = new Set()
    let statsSnapshot = { data: null, error: '' }
    let statsUi = { scope: 'today', resetArmed: false, exported: false }
    let configUi = {
      loaded: false, fallback: 'strict', syncFailed: false, disablePending: false,
      models: [],
      provider: 'auto',
      model: 'auto',
      reasoningEffort: 'auto',
      reasoningEfforts: REASONING_EFFORTS,
      timeoutMs: '25000',
      maxCandidates: '4',
      redactSecrets: true,
      saving: false,
      testing: false,
      testResult: null,
      savedMessage: '',
      error: '',
    }
    let resetArmTimer = null
    let exportNoticeTimer = null
    let configSavedTimer = null
    let preferenceResetTimer = null
    let statsTag = ''
    let configTag = ''
    let statsRequest = 0
    let configRequest = 0
    let modelsRequest = 0
    let testRequest = 0
    let testCtrl = null
    const runtime = { ctx: null, t: null }

    function subscribeEnabled(fn) { enabledListeners.add(fn); return () => enabledListeners.delete(fn) }
    function subscribeSug(fn) { sugListeners.add(fn); return () => sugListeners.delete(fn) }
    function subscribePrefs(fn) { prefsListeners.add(fn); return () => prefsListeners.delete(fn) }
    function subscribeStats(fn) { statsListeners.add(fn); return () => statsListeners.delete(fn) }
    function subscribeStatsUi(fn) { statsUiListeners.add(fn); return () => statsUiListeners.delete(fn) }
    function subscribeConfigUi(fn) { configUiListeners.add(fn); return () => configUiListeners.delete(fn) }
    function notifyEnabled() { for (const fn of [...enabledListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifySug() { sugRevision += 1; for (const fn of [...sugListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifyPrefs() { for (const fn of [...prefsListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifyStats() { for (const fn of [...statsListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifyStatsUi() { for (const fn of [...statsUiListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifyConfigUi() { for (const fn of [...configUiListeners]) { try { fn() } catch { /* ignore */ } } }
    function useEnabled() { return useSyncExternalStore(subscribeEnabled, () => enabled) }
    function useSugRevision() { return useSyncExternalStore(subscribeSug, () => sugRevision) }
    function usePrefs() { return useSyncExternalStore(subscribePrefs, () => prefs) }
    function useStats() { return useSyncExternalStore(subscribeStats, () => statsSnapshot) }
    function useStatsUi() { return useSyncExternalStore(subscribeStatsUi, () => statsUi) }
    function useConfigUi() { return useSyncExternalStore(subscribeConfigUi, () => configUi) }

    function warn(message) { try { console.warn('[composer-autocomplete]', message) } catch { /* ignore */ } }

    const ghost = createGhostController({
      React, API, MAX_AGE_MS, warn, useSugRevision,
      getRuntime: () => runtime,
      getEnabled: () => enabled,
      getPrefs: () => prefs,
      getSettingsEpoch: () => settingsEpoch,
      isPrivacyActive: sid => Boolean(privacy.get(sid)?.active),
      notifySug,
    })

    // ---- privacy & pause state -----------------------------------------------

    function signalPrivacyChange() {
      // No identifiers, state or conversation data cross the storage channel.
      try {
        window.localStorage.setItem(PRIVACY_SIGNAL, '1')
        window.localStorage.removeItem(PRIVACY_SIGNAL)
      } catch { /* focus also refreshes inactive windows */ }
    }
    function forgetPrivacy(sid, failed = false) {
      const known = privacy.delete(sid)
      if (failed) privacyErrors.add(sid)
      if (known || failed) notifySug()
    }
    function reflectPrivacy(sid, data) {
      if (typeof data.privateSession !== 'boolean') return
      if (typeof document !== 'undefined' && document.hidden) return
      const active = data.privateSession
      const error = Boolean(data.privacyError)
      const readError = Boolean(data.privacyReadError)
      const temporary = data.privacyPersistent === false
      const privacyRevision = data.privacyRevision
      const previous = privacy.get(sid)
      if (active) ghost.clearSessionPreview(sid)
      const recovered = privacyErrors.delete(sid)
      const confirmed = active && unconfirmedPrivacy.delete(sid)
      if (!recovered && !confirmed && previous?.active === active && previous.error === error &&
          previous.readError === readError && previous.temporary === temporary &&
          previous.privacyRevision === privacyRevision) return
      privacy.set(sid, { active, error, readError, temporary, privacyRevision, epoch: data.settingsEpoch })
      notifySug()
    }
    // With global predictions disabled, read only non-content toolbar state.
    // A state read must never mark presence, subscribe to SSE or load history.
    async function readPrivacy(sid, signal) {
      if (writing) await writing
      const startedEpoch = settingsEpoch
      const res = await fetch(API + '/session-state?sessionId=' + encodeURIComponent(sid), { cache: 'no-store', signal })
      const j = await res.json()
      if (signal.aborted || startedEpoch !== settingsEpoch ||
          (j?.settingsEpoch === settingsEpoch && j.settingsRevision < settingsRevision)) return
      if (!res.ok || typeof j.privateSession !== 'boolean' || !receiveSettings(j)) throw new Error()
      reflectPrivacy(sid, j)
    }
    async function changePrivacy(sid, target, seen) {
      if (changingPrivacy.has(sid) || seen?.readError) return
      // A background refresh must never grant permission to exit a newer lock.
      if (!target && (!seen?.active || !Number.isSafeInteger(seen.privacyRevision))) return
      changingPrivacy.add(sid)
      privacyErrors.delete(sid)
      ghost.clearSessionPreview(sid)
      notifySug()
      const ctrl = new AbortController()
      const timeout = setTimeout(() => ctrl.abort(), MAX_AGE_MS)
      try {
        if (!settingsEpoch || !privacy.has(sid) || !enabled) await readPrivacy(sid, ctrl.signal)
        if (!privacy.has(sid) || ctrl.signal.aborted || (!target && seen.epoch !== settingsEpoch)) throw new Error()
        const res = await fetch(API + '/privacy', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
          body: JSON.stringify({
            sessionId: sid, privateSession: target, epoch: settingsEpoch,
            ...(!target ? { privacyRevision: seen.privacyRevision } : {}),
          }),
        })
        const j = await res.json()
        if (j?.settingsEpoch !== settingsEpoch || !Number.isInteger(j.settingsRevision) || j.settingsRevision < settingsRevision) throw new Error()
        if (res.status === 409 && j.privateSession === true) {
          receiveSettings({ ...j, ok: true })
          reflectPrivacy(sid, j)
          return
        }
        if (j.privacyError && j.privateSession) {
          receiveSettings({ ...j, ok: true })
          reflectPrivacy(sid, j)
          return
        }
        if (!res.ok || j.privateSession !== target || !receiveSettings(j)) throw new Error()
        reflectPause(sid, j)
      } catch {
        if (target) unconfirmedPrivacy.add(sid)
        forgetPrivacy(sid, true)
      } finally {
        clearTimeout(timeout)
        signalPrivacyChange()
        changingPrivacy.delete(sid)
        notifySug()
      }
    }
    function reflectPause(sid, payload) {
      reflectPrivacy(sid, payload)
      if (typeof payload.paused !== 'boolean') return
      const clearedError = pauseErrors.delete(sid)
      const changed = payload.paused !== pausedSessions.has(sid)
      if (!clearedError && !changed) return
      if (payload.paused) pausedSessions.add(sid)
      else pausedSessions.delete(sid)
      if (payload.paused) ghost.updateSuggestion(sid, null)
      notifySug()
    }
    async function changePause(sid) {
      if (changingPause.has(sid)) return
      changingPause.add(sid)
      pauseErrors.delete(sid)
      notifySug()
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), MAX_AGE_MS)
      try {
        const res = await fetch(API + '/pause', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
          body: JSON.stringify({ sessionId: sid, paused: !pausedSessions.has(sid), epoch: settingsEpoch }),
        })
        const j = await res.json()
        if (!res.ok || j.settingsEpoch !== settingsEpoch || !receiveSettings(j)) throw new Error()
        reflectPause(sid, j)
      } catch {
        pauseErrors.add(sid)
      } finally {
        clearTimeout(timeout)
        changingPause.delete(sid)
        notifySug()
      }
    }

    // ---- runtime config & stats stores ---------------------------------------

    function limitsView(c) {
      return {
        timeoutMs: String(c.timeoutMs ?? 25000),
        maxCandidates: String(c.maxCandidates ?? 4),
      }
    }
    function sameView(a, b) {
      if (Object.is(a, b)) return true
      if (!a || !b || typeof a !== 'object' || typeof b !== 'object' ||
          Array.isArray(a) !== Array.isArray(b)) return false
      const keys = Object.keys(a)
      return keys.length === Object.keys(b).length &&
        keys.every(key => Object.prototype.hasOwnProperty.call(b, key) && sameView(a[key], b[key]))
    }
    function patchConfigUi(patch) {
      if (Object.keys(patch).every(key => sameView(configUi[key], patch[key]))) return
      configUi = { ...configUi, ...patch }
      notifyConfigUi()
    }
    function clearConfigSavedTimer() {
      if (configSavedTimer) { clearTimeout(configSavedTimer); configSavedTimer = null }
    }
    function clearPreferenceResetTimer() {
      if (preferenceResetTimer) { clearTimeout(preferenceResetTimer); preferenceResetTimer = null }
    }

    const drafts = new Map()
    let configBase = {}
    let savedFields = {}
    const validNumber = value => Boolean(value?.trim()) && Number.isFinite(Number(value)) && Number(value) >= 0
    const sameNumber = (value, saved) => validNumber(value) && Number(value) === Number(saved)

    function editField(key, value) {
      if (sameNumber(value, savedFields[key])) drafts.delete(key)
      else drafts.set(key, { value, base: drafts.get(key)?.base ?? configBase })
      patchConfigUi({ [key]: value })
    }

    function syncConfig(j) {
      configTag = ''
      const c = j.config
      const prevTimeout = savedFields.timeoutMs
      const prevMaxCandidates = savedFields.maxCandidates
      configBase = Number.isSafeInteger(j.configRevision) && typeof j.settingsEpoch === 'string'
        ? { baseRevision: j.configRevision, baseEpoch: j.settingsEpoch } : {}
      savedFields = limitsView(c)
      const view = { ...savedFields }
      for (const key of Object.keys(view)) {
        const draft = drafts.get(key)
        if (!draft) continue
        if (!j.readError && sameNumber(draft.value, view[key])) drafts.delete(key)
        else view[key] = draft.value
      }
      const reasoningEfforts = Array.isArray(j.reasoningEfforts) && j.reasoningEfforts.length
        ? j.reasoningEfforts : configUi.reasoningEfforts
      const nextProvider = c.provider || 'auto'
      const nextModel = c.model || 'auto'
      const nextFallback = c.fallback || 'strict'
      const nextStrategy = ['fast', 'deep'].includes(c.strategy) ? c.strategy : 'balanced'
      const nextEffort = reasoningEfforts.includes(c.reasoningEffort) ? c.reasoningEffort : 'auto'
      const modelChanged = configUi.loaded && (
        nextProvider !== configUi.provider || nextModel !== configUi.model ||
        nextFallback !== configUi.fallback || nextStrategy !== configUi.strategy ||
        nextEffort !== configUi.reasoningEffort
      )
      const testConfigChanged = modelChanged || (configUi.loaded && (
        savedFields.timeoutMs !== prevTimeout || savedFields.maxCandidates !== prevMaxCandidates
      ))
      if (testConfigChanged) abortModelTest()
      patchConfigUi({
        ...(!j.readError ? { confirmReset: null } : {}),
        ...view, readError: Boolean(j.readError), loaded: !j.readError,
        provider: nextProvider, model: nextModel, fallback: nextFallback,
        strategy: nextStrategy,
        reasoningEfforts,
        reasoningEffort: nextEffort,
        redactSecrets: c.redactSecrets !== false,
        personalization: c.personalization === true, preferences: j.preferences ?? null,
      })
    }

    function readView(path, tag) {
      return fetch(API + path, {
        cache: 'no-store', ...(tag ? { headers: { 'If-None-Match': tag } } : {}),
      })
    }
    async function loadConfigView(background = false) {
      if (configUi.saving || configUi.recovering) return
      const request = ++configRequest
      if (!background) patchConfigUi({ loaded: false, error: '' })
      try {
        const tag = background && configUi.loaded ? configTag : ''
        const res = await readView('/config', tag)
        if (res.status === 304 && tag) return
        const j = await res.json()
        if (request !== configRequest) return
        if (!res.ok || !j?.ok || !j.config) throw new Error()
        syncConfig(j)
        configTag = res.headers?.get?.('ETag') || ''
        if (!background || configUi.error === 'configLoadError') {
          patchConfigUi({ error: j.lastSaveError ? 'CONFIG_WRITE_FAILED' : '', editingPreferences: false })
        }
      } catch {
        if (request === configRequest) patchConfigUi({ loaded: false, error: 'configLoadError' })
      }
    }
    async function recoverStorage(target) {
      if (configUi.recovering || configUi.saving) return
      configRequest++
      patchConfigUi({ recovering: true, confirmReset: null, recoveryError: '' })
      const body = target ? { action: 'backup-reset', target } : { action: 'retry' }
      let error = ''
      try {
        const res = await fetch(API + '/storage/retry', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        })
        const j = await res.json()
        if (!res.ok || !j?.ok) error = j?.error === 'CONFIG_RECOVERY_FAILED' ? j.error : 'recoveryError'
      } catch { error = 'recoveryError' }
      patchConfigUi({ recovering: false, recoveryError: error })
      await Promise.all([loadConfigView(), loadStatsView()])
    }
    async function loadModelsView(refresh = false) {
      const request = ++modelsRequest
      try {
        const res = await fetch(API + '/models' + (refresh ? '?refresh=1' : ''), { cache: 'no-store' })
        if (!res.ok) return
        const j = await res.json()
        if (request !== modelsRequest || !j?.ok || !Array.isArray(j.models)) return
        patchConfigUi({ models: j.models })
      } catch { /* catalog unavailable */ }
    }
    function abortModelTest() {
      testRequest += 1
      if (testCtrl) {
        try { testCtrl.abort() } catch { /* ignore */ }
        testCtrl = null
      }
      if (configUi.testing || configUi.testResult !== null) {
        patchConfigUi({ testing: false, testResult: null })
      }
    }
    async function testModelConnection() {
      if (!configUi.loaded || configUi.saving || configUi.recovering || configUi.testing) return
      const request = ++testRequest
      if (testCtrl) { try { testCtrl.abort() } catch { /* ignore */ } }
      patchConfigUi({ testing: true, testResult: null })
      const ctrl = testCtrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 16000)
      try {
        const res = await fetch(API + '/test', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: '{}', signal: ctrl.signal,
        })
        const j = await res.json().catch(() => null)
        if (request !== testRequest) return
        if (j?.ok) {
          patchConfigUi({
            testing: false,
            testResult: {
              ok: true, outcome: j.outcome, latencyMs: j.latencyMs ?? null,
              resolved: j.resolved || null, preview: j.preview || null,
            },
          })
        } else {
          patchConfigUi({
            testing: false,
            testResult: {
              ok: false, error: j?.error || 'modelTestFailed',
              errorModel: j?.errorModel || null, timeout: j?.timeout || null,
              latencyMs: j?.latencyMs ?? null,
            },
          })
        }
      } catch {
        if (request !== testRequest) return
        patchConfigUi({ testing: false, testResult: { ok: false, error: 'modelTestFailed' } })
      } finally {
        clearTimeout(timer)
        if (testCtrl === ctrl) testCtrl = null
      }
    }
    async function saveRuntimeConfig(fields) {
      if (!configUi.loaded || configUi.saving || configUi.recovering) return
      const submitted = new Map()
      const patch = {}
      let base = configBase
      for (const [key, value] of Object.entries(fields)) {
        if (['provider', 'model', 'fallback', 'redactSecrets', 'personalization', 'strategy', 'reasoningEffort'].includes(key)) { patch[key] = value; continue }
        const draft = drafts.get(key)
        if (!draft) continue
        submitted.set(key, draft)
        patch[key] = value
        if (draft.base.baseEpoch !== configBase.baseEpoch || draft.base.baseRevision < base.baseRevision) base = draft.base
      }
      if (!Object.keys(patch).length) return
      clearConfigSavedTimer()
      configRequest++
      patchConfigUi({ saving: true, savedMessage: '', error: '', editingPreferences: patch.personalization !== undefined })
      try {
        const res = await fetch(API + '/config', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...patch, ...base }),
        })
        const j = await res.json().catch(() => null)
        if (res.status === 409 && j?.error === 'CONFIG_CONFLICT' && j.config) {
          syncConfig(j)
          for (const id of submitted.keys()) {
            const draft = drafts.get(id)
            if (draft) draft.base = configBase
          }
          const immediateKeys = ['provider', 'model', 'fallback', 'redactSecrets', 'personalization', 'strategy', 'reasoningEffort']
          const hasDraftDiff = [...submitted.keys()].some(id => drafts.has(id))
          const hasImmediateDiff = immediateKeys.some(k => Object.prototype.hasOwnProperty.call(patch, k) && patch[k] !== j.config[k])
          if (!hasDraftDiff && !hasImmediateDiff) {
            const tr = runtime.t
            patchConfigUi({
              saving: false,
              editingPreferences: false,
              error: '',
              savedMessage: tr ? tr(j.persisted === false ? 'configTemporary' : 'configSaved') : 'Saved',
            })
            configSavedTimer = setTimeout(() => {
              configSavedTimer = null
              if (configUi.savedMessage) patchConfigUi({ savedMessage: '' })
            }, 2500)
            return
          }
          patchConfigUi({ saving: false, error: 'CONFIG_CONFLICT' })
          return
        }
        if (!res.ok || !j?.ok || !j.config) {
          const error = j?.error === 'CONFIG_WRITE_FAILED' ? 'CONFIG_WRITE_FAILED'
            : res.status === 400 ? 'configInvalid' : 'configSaveError'
          patchConfigUi({ saving: false, error })
          return
        }
        for (const [id, draft] of submitted) if (drafts.get(id) === draft) drafts.delete(id)
        syncConfig(j)
        for (const id of submitted.keys()) {
          const newer = drafts.get(id)
          if (newer) newer.base = configBase
        }
        const tr = runtime.t
        const modelChanged = patch.strategy !== undefined || patch.provider !== undefined || patch.model !== undefined || patch.fallback !== undefined || patch.reasoningEffort !== undefined
        const testConfigChanged = modelChanged || patch.timeoutMs !== undefined || patch.maxCandidates !== undefined
        if (testConfigChanged) abortModelTest()
        patchConfigUi({
          saving: false,
          editingPreferences: false,
          savedMessage: tr ? tr(j.persisted === false ? 'configTemporary' : 'configSaved') : 'Saved',
          error: '',
        })
        if (patch.personalization !== undefined || modelChanged) {
          receiveSettings(j)
          refreshStreams(true)
        }
        configSavedTimer = setTimeout(() => {
          configSavedTimer = null
          if (configUi.savedMessage) patchConfigUi({ savedMessage: '' })
        }, 2500)
        void loadStatsView()
      } catch {
        patchConfigUi({ saving: false, savedMessage: '', error: 'configSaveError' })
      }
    }

    async function resetPreferences() {
      if (configUi.saving || configUi.recovering) return
      clearPreferenceResetTimer()
      if (!configUi.confirmPreferences) {
        patchConfigUi({ confirmPreferences: true, resetNotice: '' })
        preferenceResetTimer = setTimeout(() => patchConfigUi({ confirmPreferences: false }), RESET_CONFIRM_MS)
        return
      }
      configRequest++
      configTag = ''
      patchConfigUi({ saving: true, confirmPreferences: false })
      const ctrl = new AbortController()
      const timeout = setTimeout(() => ctrl.abort(), MAX_AGE_MS)
      try {
        const res = await fetch(API + '/preferences/reset', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
          body: JSON.stringify({ action: 'reset', epoch: configBase.baseEpoch || settingsEpoch }),
        })
        const j = await res.json()
        if (!res.ok || !j?.ok || !j.preferences) throw new Error()
        patchConfigUi({ preferences: j.preferences, resetNotice: 'preferencesCleared' })
        refreshStreams(true)
      } catch {
        patchConfigUi({ resetNotice: 'preferencesResetFailed' })
      } finally {
        clearTimeout(timeout)
        patchConfigUi({ saving: false })
        preferenceResetTimer = setTimeout(() => patchConfigUi({ resetNotice: '' }), RESET_CONFIRM_MS)
        await loadConfigView(true)
      }
    }

    function setStatsScope(scope) {
      const next = scope === 'totals' ? 'totals' : 'today'
      if (statsUi.scope === next) return
      statsUi = { ...statsUi, scope: next }
      notifyStatsUi()
    }
    function clearExportNotice() {
      if (exportNoticeTimer) { clearTimeout(exportNoticeTimer); exportNoticeTimer = null }
      if (!statsUi.exported) return
      statsUi = { ...statsUi, exported: false }
      notifyStatsUi()
    }
    function exportStatsJson() {
      const payload = buildSanitizedStatsExport(statsSnapshot.data)
      if (!payload) return
      const json = JSON.stringify(payload, null, 2)
      const date = payload.today?.date || new Date().toISOString().slice(0, 10)
      let ok = true
      try {
        if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof document !== 'undefined' && typeof document.createElement === 'function') {
          const blob = new Blob([json], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = 'dsh-autocomplete-stats-' + date + '.json'
          document.body?.appendChild?.(a)
          a.click?.()
          a.remove?.()
          setTimeout(() => { try { URL.revokeObjectURL(url) } catch { /* ignore */ } }, 1000)
        }
      } catch { ok = false }
      if (!ok) return
      if (exportNoticeTimer) clearTimeout(exportNoticeTimer)
      statsUi = { ...statsUi, exported: true }
      notifyStatsUi()
      exportNoticeTimer = setTimeout(() => {
        exportNoticeTimer = null
        if (!statsUi.exported) return
        statsUi = { ...statsUi, exported: false }
        notifyStatsUi()
      }, RESET_CONFIRM_MS)
    }
    function disarmStatsReset() {
      if (resetArmTimer) { clearTimeout(resetArmTimer); resetArmTimer = null }
      if (!statsUi.resetArmed) return
      statsUi = { ...statsUi, resetArmed: false }
      notifyStatsUi()
    }
    function armStatsReset() {
      if (resetArmTimer) clearTimeout(resetArmTimer)
      statsUi = { ...statsUi, resetArmed: true }
      notifyStatsUi()
      resetArmTimer = setTimeout(() => {
        resetArmTimer = null
        if (!statsUi.resetArmed) return
        statsUi = { ...statsUi, resetArmed: false }
        notifyStatsUi()
      }, RESET_CONFIRM_MS)
    }

    // ---- cross-window preferences & host sync --------------------------------

    function installSettings(on, next, save = true) {
      const changed = enabled !== on
      const changedPrefs = Object.keys(prefs).some((key) => prefs[key] !== next[key])
      if (!changed && !changedPrefs) return
      const invalidate = !on || next.memory !== prefs.memory || next.contextTurns !== prefs.contextTurns
      enabled = on
      if (changed && !on) for (const owner of pollOwners.values()) owner.pause()
      if (changedPrefs) prefs = next
      if (save) {
        try {
          if (changed) window.localStorage.setItem(ENABLED_KEY, enabled ? '1' : '0')
          if (changedPrefs) window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
        } catch { /* storage may be disabled */ }
      }
      if (invalidate) ghost.clearLocalSuggestions()
      if (changed) notifyEnabled()
      if (changedPrefs) notifyPrefs()
    }

    function setPref(key, value) {
      if (prefs[key] === value) return
      installSettings(enabled, { ...prefs, [key]: value })
      if (key !== 'escDismiss') sendSettings({ [key === 'openSession' ? 'predictOnOpen' : key]: value })
    }

    function setContextTurns(value) {
      setPref('contextTurns', normalizeTurns(value))
    }

    function setEnabled(next) {
      const value = Boolean(next)
      if (value === enabled) return
      installSettings(value, prefs)
      sendSettings({ enabled: value })
    }

    async function loadStatsView() {
      const request = ++statsRequest
      let next
      try {
        const tag = statsSnapshot.error ? '' : statsTag
        const res = await readView('/stats', tag)
        if (res.status === 304 && tag) return
        const j = await res.json()
        if (request !== statsRequest) return
        if (res.ok && j?.ok && j.today) {
          statsTag = res.headers?.get?.('ETag') || ''
          next = { data: j, error: '' }
        } else next = { ...statsSnapshot, error: j?.error === 'STATS_READ_FAILED' ? 'STATS_READ_FAILED' : 'statsRequestError' }
      } catch {
        if (request !== statsRequest) return
        next = { ...statsSnapshot, error: 'statsRequestError' }
      }
      if (sameView(statsSnapshot, next)) return
      statsSnapshot = next
      notifyStats()
    }

    async function requestStatsReset() {
      try {
        const res = await fetch(API + '/stats/reset', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reset' }),
        })
        const j = await res.json()
        if (!res.ok || !j?.ok) {
          statsSnapshot = { ...statsSnapshot, error: j?.error === 'STATS_WRITE_FAILED' ? 'STATS_WRITE_FAILED' : 'statsResetError' }
          notifyStats()
          return
        }
        await loadStatsView()
      } catch {
        statsSnapshot = { ...statsSnapshot, error: 'statsResetError' }
        notifyStats()
      }
    }

    function receiveSettings(data) {
      if (!data?.ok || !data.settingsReady || !Number.isInteger(data.settingsRevision) ||
          typeof data.settingsEpoch !== 'string' || typeof data.enabled !== 'boolean') return false
      if (data.settingsEpoch !== settingsEpoch) {
        settingsGeneration += 1
        pausedSessions.clear()
        privacy.clear()
        privacyErrors.clear()
        settingsEpoch = data.settingsEpoch
        settingsRevision = -1
        ghost.clearLocalSuggestions()
      }
      if (data.settingsRevision < settingsRevision) return false
      if (!data.enabled) pausedSessions.clear()
      const matches = () => enabled === data.enabled && prefs.openSession === data.predictOnOpen &&
        prefs.contextTurns === normalizeTurns(data.contextTurns) && prefs.memory === data.memory
      if (data.settingsRevision === settingsRevision) return matches()
      settingsRevision = data.settingsRevision
      const value = key => pendingSettings.get(key)?.body[key] ?? data[key]
      installSettings(value('enabled'), {
        ...prefs, openSession: value('predictOnOpen'), contextTurns: normalizeTurns(value('contextTurns')), memory: value('memory'),
      })
      return matches()
    }

    const refreshStreams = (invalidate = false) => {
      for (const owner of pollOwners.values()) owner.refresh?.(invalidate)
    }
    function updateSyncStatus() {
      const syncFailed = [...pendingSettings.values()].some(entry => entry.failed)
      const disablePending = pendingSettings.get('enabled')?.body.enabled === false
      if (configUi.syncFailed !== syncFailed || configUi.disablePending !== disablePending) {
        patchConfigUi({ syncFailed, disablePending })
      }
    }
    function retrySettings() {
      for (const entry of [...pendingSettings.values()]) {
        if (entry.failed) sendSettings(entry.body.init ? null : entry.body)
      }
    }
    function sendSettings(patch, retry = true) {
      if (!patch && writing) return
      const generation = ++settingsGeneration
      const body = patch ?? { init: true, enabled, predictOnOpen: prefs.openSession }
      if (!patch) {
        let saved
        try { saved = JSON.parse(window.localStorage.getItem(PREFS_KEY)) } catch {}
        if (Number.isInteger(saved?.contextTurns)) body.contextTurns = prefs.contextTurns
        if (typeof saved?.memory === 'boolean') body.memory = prefs.memory
      }
      const key = patch ? Object.keys(patch)[0] : 'init'
      const entry = { body, failed: false }
      pendingSettings.set(key, entry)
      updateSyncStatus()
      const current = () => runtime.ctx && pendingSettings.get(key) === entry
      const previous = writing
      const request = (async () => {
        if (previous) await previous
        if (!current()) return
        const ctrl = new AbortController()
        const timeout = setTimeout(() => ctrl.abort(), MAX_AGE_MS)
        try {
          const res = await fetch(API + '/state', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body), signal: ctrl.signal,
          })
          if (!res.ok) throw new Error('HTTP ' + res.status)
          const data = await res.json()
          if (!current()) return
          if (!data?.ok || (patch && data[key] !== body[key])) throw new Error('unconfirmed setting')
          pendingSettings.delete(key)
          if (data.settingsReady) pendingSettings.delete('init')
          if (generation === settingsGeneration) receiveSettings(data)
          updateSyncStatus()
        } catch {
          if (!current()) return
          warn('state update failed')
          entry.failed = true
          updateSyncStatus()
          if (retry) setTimeout(() => {
            if (current()) sendSettings(patch, false)
          }, 500)
        } finally {
          clearTimeout(timeout)
        }
      })()
      writing = request
      request.then(() => {
        if (writing !== request) return
        writing = null
        refreshStreams()
      })
    }

    // Older hosts may include the original provider response, even in an error code.
    const predictionErrors = new Set([
      'TIMEOUT', 'NO_MODEL', 'NO_SESSION_MODEL',
      'CONFIG_READ_FAILED', 'STATS_READ_FAILED',
      'NO_RESULT', 'LLM_UNAVAILABLE', 'AUTH_FAILED', 'RATE_LIMITED', 'ACCOUNT_QUOTA', 'MODEL_UNAVAILABLE', 'PROVIDER_ERROR',
    ])
    function predictionMessage(t, payload) {
      if (!predictionErrors.has(payload.error)) return t('PROVIDER_ERROR')
      const limit = payload.timeout?.ms
      const message = payload.error === 'TIMEOUT' && Number.isSafeInteger(limit) && limit >= 100 && limit <= 120000
        ? t(payload.timeout.fast === true ? 'timeoutFast' : 'timeoutLimit').replace('{ms}', String(limit))
        : t(payload.error)
      if (payload.error === 'CONFIG_READ_FAILED' || payload.error === 'STATS_READ_FAILED') return message
      const actual = modelLabel(payload.errorModel)
      return actual ? message + ' (' + actual + ')' : message
    }

    // ---- toolbar toggle button ---------------------------------------------

    function makeToggle(t) {
      return function ComposerAutocompleteToggle(props) {
        const on = useEnabled()
        useSugRevision()
        const sid = props.sessionId
        const inputMode = props.useInput ? props.useInput(input => input?.draft ? 'draft' :
          input?.draft === '' && !input.attachmentIds?.length && input.phase === 'plain' ? 'empty' : 'other') : 'empty'
        const eligible = inputMode === 'empty'
        const timingRef = useRef(null)
        const issue = sid ? ghost.issues.get(sid) : null
        const { syncFailed, disablePending } = useConfigUi()
        const busy = Boolean(on && sid && ghost.generatingSessions.has(sid))
        const actual = ghost.suggestions.get(sid)?.actual
        const sessionPaused = Boolean(on && sid && pausedSessions.has(sid))
        const mode = privacy.get(sid)
        const pendingPrivacy = changingPrivacy.has(sid)
        const failedPrivacy = privacyErrors.has(sid) || unconfirmedPrivacy.has(sid)
        const locked = Boolean(mode?.active)
        const statusActive = Boolean(on && !sessionPaused && !locked && !pendingPrivacy)
        const privacyHint = mode?.readError ? t('privacyDamagedHint')
          : mode?.error ? t('privacyTemporaryError') : failedPrivacy ? t('privacyFailed')
          : locked ? t(mode.temporary ? 'privacyTemporaryExit' : 'privacyExit') : t('privacyEnter')
        const privacyLabel = pendingPrivacy ? t('privacyPending') : mode?.readError ? t('privacyDamaged')
          : mode?.error ? t('privacyTemporaryWarning') : failedPrivacy ? t('privacyUnknown')
          : !mode ? t('privacyPending') : locked ? t(mode.temporary ? 'privacyTemporary' : 'privacyOn') : t('privacyOff')
        const actionHint = locked && on ? t('privacyBlocked') : !on ? t('toggleOffTitle') : sessionPaused ? t('statusOffTitle') : t('statusOnTitle')
        const pauseError = sid && pauseErrors.has(sid) ? t('pauseFailed') : ''
        const title = (disablePending ? t('disablePending') : actionHint) +
          (pauseError ? ' ⚠ ' + pauseError : '') +
          (syncFailed ? ' ⚠ ' + t('syncError') : '') +
          (busy ? t('toggleBusySuffix') : '') +
          (actual ? '\n' + t('actualModel') + ' · ' + actual : '') +
          (issue ? '\n' + t('errorPrefix') + shorten(issue.message, 160) : '')

        useEffect(() => {
          const observed = timingRef.current
          timingRef.current = null
          if (!on || !sid) return undefined
          if (!privacy.get(sid)?.active && !changingPrivacy.has(sid) && inputMode === 'draft' && observed?.sessionId === sid && observed.epoch === settingsEpoch && !document.hidden) {
            fetch(API + '/input-start', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(observed), keepalive: true,
            }).catch(() => {})
          }
          const clear = (transition = false) => {
            if (!transition) timingRef.current = null
            ghost.updateSuggestion(sid, null)
            ghost.updateIssue(sid, null)
            ghost.setGenerating(sid, false)
          }
          const applyPayload = (j) => {
            if (!eligible) {
              if (j?.settingsReady === false) sendSettings()
              else if (receiveSettings(j) && typeof j.paused === 'boolean') reflectPause(sid, j)
              return POLL_IDLE_MS
            }
            if (j?.ok && j.settingsReady === false) {
              ghost.clearLocalSuggestions()
              sendSettings()
              return POLL_MS
            }
            if (!receiveSettings(j) || !enabled) {
              clear()
              return POLL_MS
            }
            if (typeof j.paused === 'boolean') reflectPause(sid, j)
            if (j.paused || j.privateSession || changingPrivacy.has(sid)) { clear(); return POLL_IDLE_MS }
            timingRef.current = j.timingId ? { timingId: j.timingId, sessionId: sid, epoch: settingsEpoch } : null
            ghost.setGenerating(sid, j.status === 'generating')
            if (j.suggestion && typeof j.suggestion.text === 'string') {
              ghost.mutedIssues.delete(sid)
              ghost.updateSuggestion(sid, j.suggestion)
              ghost.updateIssue(sid, null)
              return POLL_IDLE_MS
            }
            ghost.updateSuggestion(sid, null)
            if (j.status === 'error' && j.error) {
              ghost.updateIssue(sid, predictionMessage(t, j), j.errorId)
              return POLL_IDLE_MS
            }
            ghost.mutedIssues.delete(sid)
            ghost.updateIssue(sid, null)
            if (j.status === 'generating') return POLL_GENERATING_MS
            if (j.abstained) return POLL_IDLE_MS
            return POLL_MS
          }
          return subscribeSession({
            sid, eligible, pollOwners, API, MAX_AGE_MS, POLL_MS, clear, applyPayload,
            interrupted: () => forgetPrivacy(sid, true),
            state: {
              get enabled() { return enabled },
              get generation() { return settingsGeneration },
              get writing() { return writing },
            },
          })
        }, [on, sid, inputMode])

        useEffect(() => {
          if (!sid) return undefined
          if (on) return () => forgetPrivacy(sid)
          let ctrl
          const refresh = () => {
            ctrl?.abort()
            if (document.hidden) return
            if (changingPrivacy.has(sid)) return
            const request = ctrl = new AbortController()
            const timer = setTimeout(() => {
              if (request.signal.aborted) return
              request.abort()
              forgetPrivacy(sid, true)
            }, MAX_AGE_MS)
            readPrivacy(sid, request.signal).catch(() => {
              if (!request.signal.aborted && !changingPrivacy.has(sid)) forgetPrivacy(sid, true)
            }).finally(() => clearTimeout(timer))
          }
          refresh()
          privacyReaders.add(refresh)
          window.addEventListener?.('focus', refresh)
          document.addEventListener?.('visibilitychange', refresh)
          return () => {
            ctrl?.abort()
            privacyReaders.delete(refresh)
            window.removeEventListener?.('focus', refresh)
            document.removeEventListener?.('visibilitychange', refresh)
            forgetPrivacy(sid)
          }
        }, [on, sid])

        return h(React.Fragment, null,
          h('button', {
            key: 'button', type: 'button', className: 'dsh-ca-toggle',
            'data-on': statusActive ? '1' : undefined,
            'data-status': !on ? 'off' : locked ? 'private' : statusActive ? 'on' : 'paused',
            'data-busy': busy ? '1' : undefined,
            'aria-pressed': statusActive,
            'aria-label': actionHint,
            disabled: Boolean((on && locked) || pendingPrivacy || changingPause.has(sid)),
            title,
            onClick: () => {
              if (!enabled) { setEnabled(true); return }
              if (sid) { void changePause(sid); return }
              setEnabled(false)
            },
          },
            h(IconAutocomplete),
            h('span', { key: 'status-label', className: 'dsh-ca-toggle-label' }, t(!on ? 'switchOff' : pendingPrivacy ? 'privacyPending' : locked ? 'privacySuspended' : statusActive ? 'statusEnabled' : 'statusPaused')),
            syncFailed ? '⚠' : null,
            issue || pauseError ? h('span', {
              key: 'issue-dot', className: 'dsh-ca-toggle-issue', 'aria-hidden': true,
              style: {
                position: 'absolute', top: '2px', right: '2px', width: '7px', height: '7px',
                borderRadius: '50%', background: 'var(--dsw-alias-state-error-primary, #e5484d)',
                boxShadow: '0 0 0 2px var(--dsw-alias-bg-layer-1, #fff)',
              },
            }) : null,
          ),
          sid && h('button', {
            key: 'privacy', type: 'button', className: 'dsh-ca-privacy',
            'aria-label': privacyLabel + ' · ' + privacyHint, title: privacyHint,
            'aria-pressed': locked && !failedPrivacy,
            disabled: pendingPrivacy || changingPause.has(sid) || Boolean(mode?.readError) ||
              (!mode && !failedPrivacy) ||
              (locked && !mode.error && !Number.isSafeInteger(mode.privacyRevision)),
            'data-warning': mode?.error || failedPrivacy ? '1' : undefined,
            onClick: () => changePrivacy(sid, !locked || failedPrivacy || Boolean(mode?.error), mode),
          },
            h('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true },
              h('rect', { x: 4, y: 10, width: 16, height: 12, rx: 3 }),
              h('path', { d: locked ? 'M7 10V7a5 5 0 0110 0v3' : 'M7 10V7a5 5 0 0110 0' }),
            ),
            h('span', { 'aria-live': 'polite' }, privacyLabel)),
        )
      }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        runtime.ctx = ctx
        ctx.effect(() => {
          const unmountStyle = mountSharedStyle()
          const onStorage = (event) => {
            if (!event) return
            if (event.key === PRIVACY_SIGNAL && event.newValue === '1') {
              for (const refresh of [...privacyReaders]) refresh()
              return
            }
            if (event.key !== null && event.key !== ENABLED_KEY && event.key !== PREFS_KEY) return
            settingsGeneration += 1
            const on = readEnabled(), next = loadPrefs()
            if (on !== enabled) pendingSettings.delete('enabled')
            for (const field of ['openSession', 'contextTurns', 'memory']) {
              if (prefs[field] !== next[field]) pendingSettings.delete(field === 'openSession' ? 'predictOnOpen' : field)
            }
            updateSyncStatus()
            installSettings(on, next, false)
          }
          window.addEventListener('storage', onStorage)
          return () => {
            unmountStyle()
            disarmStatsReset()
            clearExportNotice()
            clearPreferenceResetTimer()
            clearConfigSavedTimer()
            window.removeEventListener('storage', onStorage)
            settingsGeneration += 1
            settingsRevision = -1
            pendingSettings.clear()
            pausedSessions.clear()
            changingPause.clear()
            pauseErrors.clear()
            privacy.clear()
            changingPrivacy.clear()
            privacyErrors.clear()
            unconfirmedPrivacy.clear()
            privacyReaders.clear()
            drafts.clear()
            savedFields = {}
            configBase = {}
            statsTag = ''
            configTag = ''
            abortModelTest()
            ghost.resetState()
            runtime.ctx = null
            runtime.t = null
          }
        })

        ctx.effect(() => {
          const d1 = ctx.locale.register(NS, 'zh', ZH)
          const d2 = ctx.locale.register(NS, 'en', EN)
          return () => { try { d1() } catch {} try { d2() } catch {} }
        })
        const t = ctx.locale.bind(NS)
        runtime.t = t

        sendSettings()
        ghost.attachPlaceholderSlot(ctx)
        ghost.attachKeyboardHandlers(ctx)

        const ToggleEntry = makeToggle(t)
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left', id: 'composer-autocomplete-toggle', order: 21,
        }, ToggleEntry))

        const SettingsPage = makeSettings({
          React, t, SETTINGS_STYLE, VARIANT_KEY_RE, CONTEXT_TURNS_MIN, CONTEXT_TURNS_MAX, renderStats,
          useEnabled, usePrefs, useStatsUi, useConfigUi, useStats,
          getEnabled: () => enabled,
          getPrefs: () => prefs,
          getConfigUi: () => configUi,
          getStatsUi: () => statsUi,
          setEnabled, setPref, setContextTurns,
          loadStatsView, loadConfigView, loadModelsView, saveRuntimeConfig, editField,
          testModelConnection, abortModelTest, formatPredictionError: (payload) => predictionMessage(t, payload),
          recoverStorage, resetPreferences, retrySettings,
          setStatsScope, armStatsReset, disarmStatsReset, requestStatsReset, exportStatsJson,
          patchConfigUi, clearPreferenceResetTimer,
        })
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'composer-autocomplete', order: 5,
          label: () => t('settingsNav'), locale: NS,
        }, SettingsPage))
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon', id: 'composer-autocomplete', order: 5,
          label: () => t('settingsNav'), locale: NS,
        }, SettingsIcon))
        const BundleConfig = (props) => (props && props.view === 'page' ? h(SettingsPage, null) : null)
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: 'dsh-autocomplete-desktop', locale: NS,
        }, BundleConfig))
      },
    }
  },
})
