import { ZH, EN } from './locale.js'
import { CSS, SETTINGS_STYLE } from './styles.js'
import { subscribeSession } from './transport.js'
import { renderDailyUsage } from './billing.js'
import { renderStats } from './stats.js'

/**
 * Client half of dsh-autocomplete-desktop.
 *
 * 1. conversation.input.left: a toolbar toggle button (persisted in
 *    localStorage, default OFF). While ON it polls the Host half for the
 *    current session's suggestion (the GET also refreshes presence).
 * 2. conversation.input.placeholder: while a ready suggestion exists for a
 *    session, a chain entry bound to that session renders the suggestion as
 *    ghost text in the empty built-in composer. The entry is registered only
 *    while a suggestion exists, so with no suggestion the built-in prompt
 *    still shows.
 * 3. Tab accepts the visible suggestion through the public inputActions
 *    insertText or setDraft (editable draft, never auto-sent). Accepting does not destroy
 *    the suggestion: it stays alive for this round, so clearing the draft
 *    before sending brings the ghost back. Esc explicitly dismisses it; a new
 *    turn/start (or turning the toggle off) ends it too.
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
    function clearSessionPreview(sid) {
      updateSuggestion(sid, null)
      updateIssue(sid, null)
      setGenerating(sid, false)
      mutedIssues.delete(sid)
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
      if (active) clearSessionPreview(sid)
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
      clearSessionPreview(sid)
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
          // A failed save may still force privacy for this run. Fence
          // delayed snapshots even though the settings write was rejected.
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
      if (payload.paused === pausedSessions.has(sid)) return
      if (payload.paused) pausedSessions.add(sid)
      else pausedSessions.delete(sid)
      if (payload.paused) updateSuggestion(sid, null)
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
    const pollOwners = new Map()
    const dismissed = new Map() // latest rejected suggestion id for each session
    const enabledListeners = new Set()
    const sugListeners = new Set()
    const prefsListeners = new Set()
    const statsListeners = new Set()
    const statsUiListeners = new Set()
    const configUiListeners = new Set()
    let statsSnapshot = { data: null, error: '' }
    let statsUi = { scope: 'today', resetArmed: false }
    let configUi = {
      loaded: false, fallback: 'strict', syncFailed: false, disablePending: false,
      models: [],
      provider: 'auto',
      model: 'auto',
      reasoningEffort: 'auto',
      reasoningEfforts: REASONING_EFFORTS,
      currency: '¥',
      redactSecrets: true,
      refQuery: '', refQueryCustom: false, refAutoRoute: '', refCandidates: [], refSelectedId: '',
      refKeywords: [], refSearching: false, refLoading: false, refFetchedAt: 0, refStale: false, refError: '',
      fxRate: 0, fxSource: '', fxFetchedAt: 0, fxStale: false, fxError: '', fxLoading: false,
      priceInputPerM: '0',
      priceOutputPerM: '0',
      priceCacheReadPerM: '0',
      saving: false,
      savedMessage: '',
      error: '',
    }
    let resetArmTimer = null
    let configSavedTimer = null
    let statsTag = ''
    let configTag = ''
    let statsRequest = 0
    let configRequest = 0
    let modelsRequest = 0
    const suggestions = new Map()      // sessionId -> { id, epoch, text, expiresAt }
    const generatingSessions = new Set() // sessionIds currently generating on Host
    const issues = new Map()           // sessionId -> { id, epoch, message }
    const mutedIssues = new Map()      // sessionId -> dismissed error ID, or safe message for older hosts
    const ghostRegistrations = new Map() // sessionId -> { epoch, dispose } from ctx.slots.register
    const ghostDom = new Map()         // sessionId -> { root, actions }
    const runtime = { ctx: null, t: null }
    let ghostActive = false            // conversation.input.placeholder declaration currently alive
    let ghostEpoch = 0                 // increments per declaration lifetime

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

    function limitsView(c) {
      return {
        timeoutMs: String(c.timeoutMs ?? 25000), maxCandidates: String(c.maxCandidates ?? 4),
        dailyCalls: String(c.dailyCalls ?? 0), dailyBudget: String(c.dailyBudget ?? 0),
      }
    }
    function ratesView(c) {
      const rates = c.rates?.[JSON.stringify([c.provider, c.model])] || [0, 0, 0]
      return { rateInput: String(rates[0]), rateOutput: String(rates[1]), rateCache: String(rates[2]) }
    }
    // JSON responses allocate fresh arrays and objects on every poll. Compare
    // the complete view, including storage warnings and local-day changes.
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
    // Keep a draft's original revision across background refreshes. Model
    // prices belong to a specific route even if another window switches it.
    const drafts = new Map()
    const draftKey = (key, c) => key.startsWith('rate')
      ? JSON.stringify([key, c.provider, c.model]) : key
    let configBase = {}
    let savedCurrency = null
    let savedFields = {}
    let draftRate = 0
    const moneyField = key => key.startsWith('rate') || key.startsWith('price') || key === 'dailyBudget' || key === 'currency'
    function convertPreview(view, symbol, rate) {
      const factor = symbol === '¥' ? rate : 1 / rate
      for (const key of FX_PRICE_KEYS) {
        if (Number(view[key]) > 0) view[key] = formatConvertedPrice(Number(view[key]) * factor)
      }
      view.currency = symbol
    }
    function savedView(symbol) {
      const view = { ...savedFields }
      if (symbol !== savedCurrency) convertPreview(view, symbol, draftRate)
      return view
    }
    const validNumber = value => Boolean(value?.trim()) && Number.isFinite(Number(value)) && Number(value) >= 0
    const sameNumber = (value, saved) => validNumber(value) && Number(value) === Number(saved)
    const blocksConversion = id => id.startsWith('["rate') || id === 'dailyBudget'
    function editField(key, value, symbol = configUi.currency) {
      const id = draftKey(key, configUi)
      // Compare against the last host snapshot, in the unit shown by the
      // preview. Empty text is a real draft even if the saved amount is 0.
      if (key === 'currency' ? value === savedCurrency : sameNumber(value, savedView(symbol)[key])) {
        drafts.delete(id)
      } else {
        drafts.set(id, { value, base: drafts.get(id)?.base ?? configBase })
      }
      const unblocked = configUi.error === 'saveCurrencyFirst' && ![...drafts.keys()].some(blocksConversion)
      patchConfigUi({ [key]: value, ...(unblocked ? { error: '' } : {}) })
    }
    function syncConfig(j) {
      configTag = ''
      const c = j.config
      configBase = Number.isSafeInteger(j.configRevision) && typeof j.settingsEpoch === 'string'
        ? { baseRevision: j.configRevision, baseEpoch: j.settingsEpoch } : {}
      savedFields = {
        ...limitsView(c), ...ratesView(c), currency: c.currency === '¥' ? '¥' : '$',
        priceInputPerM: String(c.priceInputPerM ?? 0),
        priceOutputPerM: String(c.priceOutputPerM ?? 0),
        priceCacheReadPerM: String(c.priceCacheReadPerM ?? 0),
      }
      if (savedCurrency && savedCurrency !== savedFields.currency) {
        // A remote switch invalidates numeric drafts expressed in the old unit.
        let discarded = false
        for (const id of drafts.keys()) {
          if (moneyField(id) || id.startsWith('["rate')) discarded = drafts.delete(id) || discarded
        }
        if (discarded) patchConfigUi({ error: 'currencyChanged' })
      }
      savedCurrency = savedFields.currency
      const view = savedView(drafts.get('currency')?.value ?? savedCurrency)
      for (const key of Object.keys(view)) {
        const id = draftKey(key, c)
        const draft = drafts.get(id)
        if (!draft) continue
        if (!j.readError && sameNumber(draft.value, view[key])) drafts.delete(id)
        else view[key] = draft.value
      }
      const reasoningEfforts = Array.isArray(j.reasoningEfforts) && j.reasoningEfforts.length
        ? j.reasoningEfforts : configUi.reasoningEfforts
      patchConfigUi({
        ...(!j.readError ? { confirmReset: null } : {}),
        ...view, readError: Boolean(j.readError), loaded: !j.readError,
        provider: c.provider || 'auto', model: c.model || 'auto', fallback: c.fallback || 'strict',
        strategy: ['fast', 'deep'].includes(c.strategy) ? c.strategy : 'balanced',
        reasoningEfforts,
        reasoningEffort: reasoningEfforts.includes(c.reasoningEffort) ? c.reasoningEffort : 'auto',
        redactSecrets: c.redactSecrets !== false,
        personalization: c.personalization === true, preferences: j.preferences ?? null,
      })
    }
    // Older hosts return full snapshots without ETags. Only validate a
    // successful view still held in this renderer; retry errors in full.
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
        if (configUi.error !== 'currencyChanged' && (!background || configUi.error === 'configLoadError')) {
          patchConfigUi({ error: j.lastSaveError ? 'CONFIG_WRITE_FAILED' : '' })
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
    const FX_PRICE_KEYS = ['priceInputPerM', 'priceOutputPerM', 'priceCacheReadPerM', 'rateInput', 'rateOutput', 'rateCache', 'dailyBudget']
    let fxRequest = 0
    let fxPromise = null
    function loadFxRate(refresh = false) {
      if (fxPromise) return fxPromise
      const request = ++fxRequest
      patchConfigUi({ fxLoading: true })
      const run = (async () => {
        try {
          const res = await fetch(API + '/fx' + (refresh ? '?refresh=1' : ''), { cache: 'no-store' })
          const j = await res.json().catch(() => null)
          if (request !== fxRequest) return 0
          const rate = Number(j?.rate)
          if (!res.ok || !j?.ok || !(rate > 0)) {
            patchConfigUi({ fxLoading: false, fxError: 'fxLoadError', ...(configUi.fxRate > 0 ? { fxStale: true } : {}) })
            return 0
          }
          patchConfigUi({
            fxRate: rate, fxSource: String(j.source || ''), fxFetchedAt: Number(j.fetchedAt) || 0,
            fxStale: Boolean(j.stale || j.error), fxError: '', fxLoading: false,
          })
          return rate
        } catch {
          if (request === fxRequest) {
            patchConfigUi({ fxLoading: false, fxError: 'fxLoadError', ...(configUi.fxRate > 0 ? { fxStale: true } : {}) })
          }
          return 0
        }
      })()
      fxPromise = run
      run.finally(() => { if (fxPromise === run) fxPromise = null })
      return run
    }
    function formatConvertedPrice(value) {
      return String(Number(value.toPrecision(8)))
    }
    function selectCurrency(symbol) {
      const from = configUi.currency === '¥' ? '¥' : '$'
      if (symbol === from || (symbol !== '$' && symbol !== '¥')) return
      if ([...drafts.keys()].some(blocksConversion)) {
        patchConfigUi({ error: 'saveCurrencyFirst' })
        return
      }
      const rate = (drafts.has('currency') && draftRate) || configUi.fxRate
      if (!(rate > 0)) { void loadFxRate(false); return }
      draftRate = rate
      const preview = { ...configUi }
      convertPreview(preview, symbol, rate)
      const baseline = savedView(symbol)
      for (const key of FX_PRICE_KEYS) {
        if (key.startsWith('price') && drafts.has(key)) editField(key, preview[key], symbol)
        else preview[key] = baseline[key]
      }
      editField('currency', symbol)
      patchConfigUi({ ...Object.fromEntries(FX_PRICE_KEYS.map(key => [key, preview[key]])), error: '' })
    }
    const REF_SEARCH_DEBOUNCE_MS = 180
    let refRequest = 0
    let refSearchRequest = 0
    let refSearchTimer = null
    let refInflight = null
    function cancelReferenceSearchTimer() {
      if (refSearchTimer) { clearTimeout(refSearchTimer); refSearchTimer = null }
    }
    function scheduleReferenceSearch(query, provider) {
      cancelReferenceSearchTimer()
      const q = String(query ?? '').trim()
      if (!q) { void searchReferencePrices('', provider); return }
      refSearchTimer = setTimeout(() => {
        refSearchTimer = null
        void searchReferencePrices(query, provider)
      }, REF_SEARCH_DEBOUNCE_MS)
    }
    async function loadReferencePrices(refresh = false) {
      const request = ++refRequest
      patchConfigUi({ refLoading: true })
      try {
        const res = await fetch(API + '/prices' + (refresh ? '?refresh=1' : ''), { cache: 'no-store' })
        const j = await res.json().catch(() => null)
        if (request !== refRequest) return
        if (!res.ok || !j?.ok) {
          patchConfigUi({ refError: 'refPriceLoadError', refLoading: false })
          return
        }
        patchConfigUi({
          refFetchedAt: Number(j.fetchedAt) || 0,
          refStale: Boolean(j.stale || j.error), refError: '', refLoading: false,
        })
      } catch {
        if (request === refRequest) patchConfigUi({ refError: 'refPriceLoadError', refLoading: false })
      }
    }
    async function searchReferencePrices(query, provider, options = {}) {
      const q = String(query ?? '').trim()
      if (!q) {
        refSearchRequest += 1
        refInflight = null
        patchConfigUi({ refCandidates: [], refSelectedId: '', refKeywords: [], refSearching: false, refError: '' })
        return
      }
      const key = String(provider || 'auto') + '\u0000' + q
      if (!options.force && refInflight && refInflight.key === key && refInflight.request === refSearchRequest) return
      const request = ++refSearchRequest
      refInflight = { key, request }
      patchConfigUi({ refSearching: true })
      try {
        const url = API + '/prices/match?q=' + encodeURIComponent(q) + '&provider=' + encodeURIComponent(provider || 'auto')
        const res = await fetch(url, { cache: 'no-store' })
        const j = await res.json().catch(() => null)
        if (request !== refSearchRequest) return
        if (!res.ok || !j?.ok || !Array.isArray(j.candidates)) {
          patchConfigUi({ refSearching: false, refCandidates: [], refSelectedId: '', refKeywords: [], refError: 'refPriceLoadError' })
          return
        }
        const candidates = j.candidates
        const selected = candidates.some(c => c && c.id === configUi.refSelectedId) ? configUi.refSelectedId : (candidates[0]?.id || '')
        patchConfigUi({
          refSearching: false, refCandidates: candidates, refSelectedId: selected,
          refKeywords: Array.isArray(j.keywords) ? j.keywords : [],
          refFetchedAt: Number(j.fetchedAt) || configUi.refFetchedAt,
          refStale: Boolean(j.stale || j.error), refError: '',
        })
      } catch {
        if (request === refSearchRequest) {
          patchConfigUi({ refSearching: false, refCandidates: [], refSelectedId: '', refKeywords: [], refError: 'refPriceLoadError' })
        }
      } finally {
        if (refInflight && refInflight.request === request) refInflight = null
      }
    }
    async function refreshReferencePrices() {
      cancelReferenceSearchTimer()
      await loadReferencePrices(true)
      if (configUi.refQuery.trim()) await searchReferencePrices(configUi.refQuery, configUi.provider, { force: true })
    }
    // Follow the configured prediction route with a fuzzy search until the
    // user types their own keyword; then leave their query alone.
    function syncReferenceSearch() {
      const provider = configUi.provider, model = configUi.model
      const explicit = provider && model && provider !== 'auto' && model !== 'auto'
      if (!explicit) {
        if (configUi.refQueryCustom) return
        if (configUi.refQuery || configUi.refAutoRoute) {
          cancelReferenceSearchTimer()
          refSearchRequest += 1
          refInflight = null
          patchConfigUi({ refQuery: '', refAutoRoute: '', refCandidates: [], refSelectedId: '', refKeywords: [], refSearching: false })
        }
        return
      }
      const route = provider + '/' + model
      if (configUi.refQueryCustom || route === configUi.refAutoRoute) return
      cancelReferenceSearchTimer()
      patchConfigUi({ refQuery: route, refAutoRoute: route, refSelectedId: '' })
      void searchReferencePrices(route, provider)
    }
    async function saveRuntimeConfig(fields) {
      if (!configUi.loaded || configUi.saving || configUi.recovering) return
      const submitted = new Map()
      const patch = {}
      let base = configBase
      for (const [key, value] of Object.entries(fields)) {
        if (['provider', 'model', 'fallback', 'redactSecrets', 'personalization', 'strategy', 'reasoningEffort'].includes(key)) { patch[key] = value; continue }
        const keys = key === 'modelRate' ? ['rateInput', 'rateOutput', 'rateCache'] : [key]
        for (const field of keys) {
          const id = draftKey(field, configUi)
          const draft = drafts.get(id)
          if (!draft) continue
          submitted.set(id, draft)
          patch[key] = value
          if (draft.base.baseEpoch !== configBase.baseEpoch || draft.base.baseRevision < base.baseRevision) base = draft.base
        }
      }
      if (patch.currency && patch.currency !== savedCurrency) patch.usdCny = draftRate
      if (!Object.keys(patch).length) return
      clearConfigSavedTimer()
      configRequest++ // a read begun before the save cannot roll back this response
      patchConfigUi({ saving: true, savedMessage: '', error: '', editingPreferences: patch.personalization !== undefined })
      try {
        const res = await fetch(API + '/config', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...patch, ...base }),
        })
        const j = await res.json().catch(() => null)
        if (res.status === 409 && j?.error === 'CONFIG_CONFLICT' && j.config) {
          const changedUnit = savedCurrency !== j.config.currency
          syncConfig(j)
          if (changedUnit && configUi.error === 'currencyChanged') {
            patchConfigUi({ saving: false })
            return
          }
          // A second, explicit save confirms the overwrite of this group only.
          for (const id of submitted.keys()) {
            const draft = drafts.get(id)
            if (draft) draft.base = configBase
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
        if (patch.provider !== undefined || patch.model !== undefined) syncReferenceSearch()
        for (const id of submitted.keys()) {
          const newer = drafts.get(id)
          if (newer) newer.base = configBase
        }
        const tr = runtime.t
        patchConfigUi({
          saving: false,
          savedMessage: tr ? tr(j.persisted === false ? 'configTemporary' : 'configSaved') : 'Saved',
          error: '',
        })
        if (patch.personalization !== undefined || patch.strategy !== undefined || patch.provider !== undefined || patch.model !== undefined || patch.fallback !== undefined || patch.reasoningEffort !== undefined) {
          receiveSettings(j)
          refreshStreams()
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

    let preferenceResetTimer
    async function resetPreferences() {
      if (configUi.saving || configUi.recovering) return
      clearTimeout(preferenceResetTimer)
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
        refreshStreams()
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
    function setGenerating(sid, busy) {
      if (!sid) return
      const had = generatingSessions.has(sid)
      if (Boolean(busy) === had) return
      if (busy) generatingSessions.add(sid)
      else generatingSessions.delete(sid)
      notifySug()
    }

    // Local changes are immediate. Only explicit clicks issue a state patch.
    // Replicated storage events and Host snapshots never echo a change back.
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
      if (invalidate) clearLocalSuggestions()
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

    function warn(message) { try { console.warn('[composer-autocomplete]', message) } catch { /* ignore */ } }

    function receiveSettings(data) {
      if (!data?.ok || !data.settingsReady || !Number.isInteger(data.settingsRevision) ||
          typeof data.settingsEpoch !== 'string' || typeof data.enabled !== 'boolean') return false
      if (data.settingsEpoch !== settingsEpoch) {
        // A restarted Host may reuse both revision numbers and suggestion ids.
        settingsGeneration += 1
        pausedSessions.clear()
        privacy.clear()
        privacyErrors.clear()
        settingsEpoch = data.settingsEpoch
        settingsRevision = -1
        clearLocalSuggestions()
      }
      if (data.settingsRevision < settingsRevision) return false
      // A global disable clears per-session pauses on the Host.
      if (!data.enabled) pausedSessions.clear()
      const matches = () => enabled === data.enabled && prefs.openSession === data.predictOnOpen &&
        prefs.contextTurns === normalizeTurns(data.contextTurns) && prefs.memory === data.memory
      if (data.settingsRevision === settingsRevision) {
        // A storage event may already have announced a change whose PATCH
        // has not made it to the Host yet. Never roll the UI back on a tie.
        return matches()
      }
      settingsRevision = data.settingsRevision
      // A new revision can acknowledge a different field. Keep unconfirmed
      // choices and never offer a suggestion generated with stale preferences.
      const value = key => pendingSettings.get(key)?.body[key] ?? data[key]
      installSettings(value('enabled'), {
        ...prefs, openSession: value('predictOnOpen'), contextTurns: normalizeTurns(value('contextTurns')), memory: value('memory'),
      })
      return matches()
    }

    // Serialize clicks so even rapid off/on/off edits reach the Host in order.
    // The generation also fences late responses after a cross-window change.
    const refreshStreams = () => {
      for (const owner of pollOwners.values()) owner.refresh?.()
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
      // Explicit choices are single-field patches. A newer choice for the
      // same field cancels both queued work and timers for the old one.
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
    // is alive (ghostActive, managed via ctx.slots.inject below); when the
    // declaration collapses and returns, still-needed sessions are registered
    // again instead of keeping stale no-op disposers.
    function syncGhosts() {
      const wanted = new Set([...suggestions.keys(), ...issues.keys()])
      for (const sid of [...ghostRegistrations.keys()]) {
        if (!wanted.has(sid)) disposeGhost(sid)
      }
      const ctx = runtime.ctx
      if (!ctx || !ghostActive) return
      for (const sid of wanted) {
        if (ghostRegistrations.has(sid)) continue
        // A pure selector bound to this exact session: other sessions keep the
        // built-in placeholder. The entry is registered only while needed.
        const select = (owner) => (owner && owner.sessionId === sid ? { sessionId: sid } : null)
        try {
          const dispose = ctx.slots.register({ name: 'conversation.input.placeholder', priority: -10, select }, GhostText)
          ghostRegistrations.set(sid, { epoch: ghostEpoch, dispose })
        } catch {
          warn('placeholder registration failed')
        }
      }
    }

    // Routing prefixes are valid; never show absolute paths, URLs or traversal segments.
    function modelLabel(route) {
      const valid = id => typeof id === 'string' && id.length <= 120 && !/^[A-Za-z]:\//.test(id) &&
        id.split('/').every(part => /^[\p{L}\p{N}_@][\p{L}\p{N}._@:+-]*$/u.test(part))
      return valid(route?.provider) && valid(route?.model) ? route.provider + '/' + route.model : ''
    }

    function updateSuggestion(sid, next) {
      if (!sid || !enabled) return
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
        suggestions.set(sid, { actual, id: next.id, epoch: settingsEpoch, text: next.text, expiresAt })
      } else {
        if (!prev) return
        suggestions.delete(sid)
      }
      notifySug()
      syncGhosts()
    }

    // Older hosts may include the original provider response, even in an error code.
    const predictionErrors = new Set([
      'DAILY_BUDGET', 'DAILY_CALL_LIMIT', 'PRICE_REQUIRED', 'TIMEOUT', 'NO_MODEL', 'NO_SESSION_MODEL',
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
    function updateIssue(sid, message, errorId) {
      if (!sid || !enabled) return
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
      issues.set(sid, { id, epoch: settingsEpoch, message: text })
      notifySug()
      syncGhosts()
    }

    function clearLocalSuggestions() {
      dismissed.clear()
      suggestions.clear()
      generatingSessions.clear()
      issues.clear()
      mutedIssues.clear()
      ghostDom.clear()
      syncGhosts()
      notifySug()
    }

    function setEnabled(next) {
      const value = Boolean(next)
      if (value === enabled) return
      installSettings(value, prefs)
      sendSettings({ enabled: value })
    }

    function dismissSuggestion(sid) {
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

    // Remember only identifiers for the editor that actually accepted Tab.
    // A submit also empties the editor, so an empty draft alone is not an undo.
    const insertions = new WeakMap()
    function retractIfEmpty(editor, target) {
      if (!target || insertions.get(editor) !== target || !isComposerEmpty(editor)) return
      insertions.delete(editor)
      if (target.epoch !== settingsEpoch || privacy.get(target.sessionId)?.active) return
      fetch(API + '/provenance', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...target, kind: 'undo' }), keepalive: true,
      }).catch(() => {})
    }

    function acceptSuggestion(sid, editor) {
      const current = suggestions.get(sid)
      const dom = ghostDom.get(sid)
      if (!current || !dom || !dom.actions) return false
      if (Date.now() >= current.expiresAt) {
        updateSuggestion(sid, null)
        return false
      }
      try {
        const actions = dom.actions
        if (actions.captureInsertion && actions.insertText) {
          const span = actions.captureInsertion()
          if (!actions.insertText(current.text, span)) return false
        } else {
          actions.setDraft(current.text)
        }
      } catch {
        warn('insert failed')
        return false
      }
      // Tell the Host this text came from accepting the prediction, so the next
      // real user message can be labelled 采纳未改 / 采纳后修改 instead of 手打.
      const receipt = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2)
      const target = { sessionId: sid, suggestionId: current.id, epoch: current.epoch, receipt }
      insertions.set(editor, target)
      try {
        fetch(API + '/provenance', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...target, kind: 'accept', text: current.text }),
          keepalive: true,
        }).catch(() => {})
      } catch { /* ignore */ }
      // Keep the suggestion alive for the rest of this round: typing only
      // hides the ghost placeholder, and clearing the draft brings it back.
      // It is destroyed by Esc, by the next turn/start, or by turning the
      // toggle off — never by accepting it with Tab.
      return true
    }

    function isComposerEmpty(el) {
      if (!el) return true
      if (typeof el.value === 'string') return el.value === ''
      // contenteditable editors often keep a trailing <br> newline or zero-width
      // placeholder after Ctrl/Cmd+Z or delete; keep real spaces non-empty.
      if (typeof el.textContent === 'string') return el.textContent.replace(/[\r\n\u200B]/g, '') === ''
      return true
    }

    function shorten(text, max = 96) {
      const chars = Array.from(String(text || '').replace(/\s+/g, ' ').trim())
      return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : chars.join('')
    }

    // ---- ghost placeholder component ---------------------------------------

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
        // The placeholder lives inside the editor's own wrapper. Find the
        // nearest ancestor that also contains the editable surface; Tab only
        // accepts while focus is inside that same composer.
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
        return h('span', { ref, className: 'dsh-ca-ghost' },
          entry.text,
          h('kbd', { key: 'tab-hint', className: 'dsh-ca-tab-hint', 'aria-hidden': true }, 'Tab'),
        )
      }
      if (!issue) return null
      const tr = runtime.t
      const prefix = tr ? tr('errorPrefix') : '⚠ 自动补全暂不可用：'
      return h('span', {
        ref, className: 'dsh-ca-ghost dsh-ca-issue', title: issue.message,
        style: { color: 'var(--dsw-alias-state-error-primary, #c0392b)', opacity: 1 },
      }, prefix + shorten(issue.message))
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
        const issue = sid ? issues.get(sid) : null
        const { syncFailed, disablePending } = useConfigUi()
        const busy = Boolean(on && sid && generatingSessions.has(sid))
        const actual = suggestions.get(sid)?.actual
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

        // Prefer same-origin SSE (/events) for instant push; automatically fall
        // back to visibility-aware adaptive polling when EventSource is absent
        // or the stream drops. No local preference is ever sent in the URL.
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
            updateSuggestion(sid, null)
            updateIssue(sid, null)
            setGenerating(sid, false)
          }
          const applyPayload = (j) => {
            if (!eligible) {
              // No history, suggestions or presence updates while drafting.
              if (j?.settingsReady === false) sendSettings()
              else if (receiveSettings(j) && typeof j.paused === 'boolean') reflectPause(sid, j)
              return POLL_IDLE_MS
            }
            if (j?.ok && j.settingsReady === false) {
              clearLocalSuggestions()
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
            setGenerating(sid, j.status === 'generating')
            if (j.suggestion && typeof j.suggestion.text === 'string') {
              mutedIssues.delete(sid)
              updateSuggestion(sid, j.suggestion)
              updateIssue(sid, null)
              return POLL_IDLE_MS
            }
            updateSuggestion(sid, null)
            if (j.status === 'error' && j.error) {
              updateIssue(sid, predictionMessage(t, j), j.errorId)
              return POLL_IDLE_MS
            }
            mutedIssues.delete(sid)
            updateIssue(sid, null)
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
            if (document.hidden) { forgetPrivacy(sid, true); return }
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

    // ---- settings page (Settings → 自动补全) --------------------------------

    function makeSettings(t) {
      return function ComposerAutocompleteSettings() {
        const on = useEnabled()
        const current = usePrefs()
        const ui = useStatsUi()
        const cfgUi = useConfigUi()
        const { data: liveStats, error: statsError } = useStats()
        // Refresh while the settings/detail page is open; the Host keeps the
        // counters, this only reads them while visible.
        useEffect(() => {
          let stopped = false
          let initialized = false
          let timer = null
          const refresh = () => {
            if (stopped || document.hidden) return
            void loadStatsView()
            void loadConfigView(initialized).then(() => {
              if (!stopped && !document.hidden) syncReferenceSearch()
            })
            if (!initialized) {
              initialized = true
              void loadModelsView(false)
              void loadFxRate(false)
            }
          }
          const visibility = () => {
            clearInterval(timer)
            if (stopped || document.hidden) return
            refresh()
            timer = setInterval(refresh, 5000)
          }
          document.addEventListener?.('visibilitychange', visibility)
          visibility()
          return () => {
            stopped = true
            document.removeEventListener?.('visibilitychange', visibility)
            clearInterval(timer)
            cancelReferenceSearchTimer()
            clearTimeout(preferenceResetTimer)
            patchConfigUi({ confirmPreferences: false, resetNotice: '' })
          }
        }, [])
        // A real, visible pill switch: track + thumb + state word, all as
        // elements with inline styles so nothing depends on CSS pseudo-elements.
        const switchButton = (checked, label, onClick, disabled = false) => h('button', {
          type: 'button', role: 'switch', 'aria-checked': checked, 'aria-label': label + '：' + (checked ? t('switchOn') : t('switchOff')),
          className: 'dsh-ca-switch', onClick, disabled, style: SETTINGS_STYLE.switch,
        },
          h('span', {
            key: 'track', className: 'dsh-ca-switch-track', 'aria-hidden': true,
            style: {
              ...SETTINGS_STYLE.track,
              background: checked ? 'var(--dsw-alias-brand-primary, #4d6bfe)' : 'rgba(128,128,128,.42)',
              boxShadow: checked ? 'none' : 'inset 0 0 0 1px rgba(128,128,128,.38)',
            },
          },
            h('span', {
              key: 'thumb', className: 'dsh-ca-switch-thumb', 'aria-hidden': true,
              style: {
                ...SETTINGS_STYLE.thumb,
                background: checked ? 'var(--dsw-alias-bg-layer-1, #ffffff)' : 'var(--dsw-alias-switch-thumb, #ffffff)',
                transform: checked ? 'translateX(18px)' : 'translateX(0px)',
              },
            }),
          ),
          h('span', { key: 'state', className: 'dsh-ca-switch-state', 'aria-hidden': true, style: SETTINGS_STYLE.state }, checked ? t('switchOn') : t('switchOff')),
        )
        const row = (title, desc, control, first) => h('div', {
          className: 'dsh-ca-row', style: first ? SETTINGS_STYLE.row : { ...SETTINGS_STYLE.row, borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))' },
        },
          h('div', { className: 'dsh-ca-row-text', style: SETTINGS_STYLE.rowText },
            h('span', { className: 'dsh-ca-row-title', style: SETTINGS_STYLE.rowTitle }, title),
            h('span', { className: 'dsh-ca-row-desc', style: SETTINGS_STYLE.rowDesc }, desc),
          ),
          control,
        )
        const turns = normalizeTurns(current.contextTurns)
        const turnLabel = t('turnUnit')
        const turnsControl = h('div', {
          role: 'radiogroup', 'aria-label': t('settingsTurnsLabel'), className: 'dsh-ca-seg', style: SETTINGS_STYLE.segments,
        }, Array.from({ length: CONTEXT_TURNS_MAX - CONTEXT_TURNS_MIN + 1 }, (_, i) => CONTEXT_TURNS_MIN + i).map((n) => {
          const active = turns === n
          return h('button', {
            key: String(n), type: 'button', role: 'radio', 'aria-checked': active,
            'aria-label': t('settingsTurnsLabel') + ' ' + n, title: t('settingsTurnsLabel') + ' ' + n,
            className: 'dsh-ca-seg-btn' + (active ? ' dsh-ca-seg-active' : ''),
            onClick: () => setContextTurns(n),
            style: { ...SETTINGS_STYLE.segment, ...(active ? SETTINGS_STYLE.segmentActive : null) },
          }, String(n) + turnLabel)
        }))
        const statsSection = renderStats({
          React, t, ui, liveStats, statsError, SETTINGS_STYLE, VARIANT_KEY_RE, setStatsScope,
          onReset() {
            if (!statsUi.resetArmed) { armStatsReset(); return }
            disarmStatsReset()
            void requestStatsReset()
          },
        })
        const inputStyle = {
          height: '28px', padding: '0 8px',
          border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
          borderRadius: '8px',
          background: 'var(--dsw-alias-bg-layer-2, transparent)',
          color: 'var(--dsw-alias-label-primary, inherit)',
          font: 'inherit', fontSize: '12px', lineHeight: '28px',
        }
        const btnStyle = {
          flex: 'none', height: '28px', padding: '0 10px',
          border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
          borderRadius: '8px', background: 'transparent',
          color: 'var(--dsw-alias-label-primary, inherit)',
          font: 'inherit', fontSize: '12px', lineHeight: '26px', cursor: 'pointer',
        }
        const profile = cfgUi.preferences
        const percent = value => Number.isFinite(value) ? (value * 100).toFixed(1) + '%' : '—'
        const profileDetails = profile && h('details', {
          className: 'dsh-ca-preferences', style: { ...SETTINGS_STYLE.rowDesc, padding: '0 0 12px' },
        },
          h('summary', { style: { cursor: 'pointer' } }, t('preferencesSummary') + ' · ' + profile.samples + ' ' + t('preferencesSamples')),
          profile.readError ? null : h(React.Fragment, null,
            cfgUi.personalization && !profile.lastSaveError && h('p', { className: 'dsh-ca-style-preview' },
              profile.hints?.[t('profileLanguage')] || t('styleThreshold')),
            h('p', null, [
              t('meanLength') + ' ' + (Number.isFinite(profile.meanLength) ? profile.meanLength.toFixed(1) : '—'),
              ...['shortRate', 'questionRate', 'punctuationRate'].map(key => t(key) + ' ' + percent(profile[key])),
            ].join(' · ')),
            h('p', null, t('lengthFeedback')),
            ...['short', 'medium', 'long'].map(size => {
              const counts = profile.byLength?.[size]
              return counts && h('div', { key: size }, t('length_' + size) + ' · ' +
                [counts.resolved, counts.effective, counts.rewritten].join(' / '))
            })),
          h('p', null, t('preferencesClearHint')),
          h('button', {
            type: 'button', className: 'dsh-ca-reset-preferences', style: btnStyle,
            disabled: cfgUi.saving || cfgUi.recovering, onClick: resetPreferences,
          }, t(cfgUi.confirmPreferences ? 'preferencesConfirm' : 'preferencesClear')),
          cfgUi.resetNotice && h('span', { role: 'status', style: { marginLeft: 8 } }, t(cfgUi.resetNotice)))
        const selectedModelValue = (cfgUi.provider === 'auto' && cfgUi.model === 'auto')
          ? 'auto'
          : (cfgUi.provider + '\u0000' + cfgUi.model)
        const modelOptions = [
          { value: 'auto', label: t('modelAutoOption') },
          ...cfgUi.models.map((m) => ({
            value: m.provider + '\u0000' + m.id,
            label: (m.name && m.name !== m.id ? m.name + ' (' + m.provider + '/' + m.id + ')' : m.provider + '/' + m.id),
          })),
        ]
        if (selectedModelValue !== 'auto' && !modelOptions.some((o) => o.value === selectedModelValue)) {
          modelOptions.push({ value: selectedModelValue, label: cfgUi.provider + '/' + cfgUi.model })
        }
        const modelControl = h('div', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', flex: 'none', maxWidth: '320px' } },
          h('select', {
            className: 'dsh-ca-select dsh-ca-model-select',
            'aria-label': t('modelSelectLabel'),
            value: selectedModelValue,
            disabled: !cfgUi.loaded || cfgUi.saving,
            onChange: (ev) => {
              const val = String(ev?.target?.value ?? 'auto')
              if (val === 'auto') { void saveRuntimeConfig({ provider: 'auto', model: 'auto' }); return }
              const sep = val.indexOf('\u0000')
              if (sep > 0) void saveRuntimeConfig({ provider: val.slice(0, sep), model: val.slice(sep + 1) })
            },
            style: { ...inputStyle, minWidth: '180px', maxWidth: '240px', cursor: 'pointer' },
          }, modelOptions.map((opt) => h('option', { key: opt.value, value: opt.value }, opt.label))),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-models-refresh',
            onClick: () => { void loadModelsView(true) },
            style: btnStyle,
          }, t('modelRefresh')),
        )
        const currencyPending = Boolean(savedCurrency && cfgUi.currency !== savedCurrency)
        const priceField = (key, label, value, width, onChange) => h('label', {
          key, style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--dsw-alias-label-secondary, inherit)' },
        },
          h('span', null, label),
          h('input', {
            type: 'number', step: 'any', min: '0',
            className: 'dsh-ca-input dsh-ca-price-' + key,
            disabled: !cfgUi.loaded || cfgUi.saving || (currencyPending && (key.startsWith('rate') || key === 'dailyBudget')),
            'aria-label': label,
            value,
            onChange: (ev) => onChange(String(ev?.target?.value ?? '')),
            style: { ...inputStyle, width, textAlign: 'right' },
          }),
        )
        const currencyOptions = [
          { symbol: '$', label: t('pricingCurrencyUsd') },
          { symbol: '¥', label: t('pricingCurrencyCny') },
        ]
        const currencySymbol = cfgUi.currency === '¥' ? '¥' : '$'
        const currencyToggle = h('div', {
          role: 'radiogroup', 'aria-label': t('pricingCurrency'), className: 'dsh-ca-seg dsh-ca-currency-toggle',
          style: SETTINGS_STYLE.segments,
        }, currencyOptions.map(({ symbol, label }) => {
          const active = currencySymbol === symbol
          return h('button', {
            key: symbol, type: 'button', role: 'radio', 'aria-checked': active,
            'aria-label': label, title: label + ' ' + symbol,
            className: 'dsh-ca-currency-btn' + (active ? ' dsh-ca-currency-active' : ''),
            disabled: !cfgUi.loaded || cfgUi.saving || (cfgUi.fxLoading && !(cfgUi.fxRate > 0)),
            onClick: () => { void selectCurrency(symbol) },
            style: { ...SETTINGS_STYLE.segment, ...(active ? SETTINGS_STYLE.segmentActive : null), fontSize: '14px', fontWeight: 600 },
          }, symbol)
        }))
        const pricingTitle = t('pricingLabel') + ' · ' + currencySymbol + '/' + t('pricingUnit')
        const fxTime = cfgUi.fxFetchedAt
          ? new Date(cfgUi.fxFetchedAt).toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
          : ''
        const fxInfo = cfgUi.fxRate > 0
          ? t('fxRateLabel') + ': 1 USD = ' + String(Number(cfgUi.fxRate.toFixed(6))) + ' CNY' +
            (fxTime ? ' · ' + fxTime + ' ' + t('fxUpdated') : '') + (cfgUi.fxStale ? ' · ' + t('fxStale') : '')
          : cfgUi.fxError ? t('fxLoadError') : cfgUi.fxLoading ? t('fxLoading') : ''
        const pricingDescNode = h(React.Fragment, null,
          t('pricingDesc'),
          h('span', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 } },
            h('span', { className: 'dsh-ca-fx-info', role: 'status', title: cfgUi.fxSource || undefined }, fxInfo),
            h('button', {
              type: 'button', className: 'dsh-ca-btn dsh-ca-fx-refresh',
              style: { ...btnStyle, padding: '3px 8px' }, disabled: cfgUi.fxLoading,
              onClick: () => { void loadFxRate(true) },
            }, t(cfgUi.fxLoading ? 'fxLoading' : 'fxRefresh'))),
          currencyPending && h('span', { style: { display: 'block' } },
            t('fxPreview'), ' 1 USD = ', draftRate, ' CNY · ', t('saveCurrencyFirst')))
        const validPrice = value => validNumber(value) && Number(value) <= 1e6
        const canSavePricing = cfgUi.loaded && !cfgUi.saving &&
          [cfgUi.priceInputPerM, cfgUi.priceOutputPerM, cfgUi.priceCacheReadPerM].every(validPrice)
        const pricingControl = h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
          currencyToggle,
          priceField('input', t('pricingInput'), cfgUi.priceInputPerM, '64px', (v) => editField('priceInputPerM', v)),
          priceField('output', t('pricingOutput'), cfgUi.priceOutputPerM, '64px', (v) => editField('priceOutputPerM', v)),
          priceField('cache', t('pricingCacheRead'), cfgUi.priceCacheReadPerM, '64px', (v) => editField('priceCacheReadPerM', v)),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-pricing-save',
            disabled: !canSavePricing,
            onClick: () => {
              if (!canSavePricing) return
              void saveRuntimeConfig({
                currency: currencySymbol,
                priceInputPerM: Number(cfgUi.priceInputPerM),
                priceOutputPerM: Number(cfgUi.priceOutputPerM),
                priceCacheReadPerM: Number(cfgUi.priceCacheReadPerM),
              })
            },
            style: { ...btnStyle, background: 'var(--dsw-alias-brand-primary, #111827)', color: 'var(--dsw-alias-bg-layer-1, #ffffff)', border: 0, fontWeight: 500 },
          }, t('pricingSave')),
        )
        const controls = (fields, saveLabel, submit) => h('div', {
          style: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end' },
        }, ...fields.map(([key, label]) => priceField(key, t(label), cfgUi[key] ?? '', '80px',
          value => editField(key, value))),
        h('button', { type: 'button', style: btnStyle, disabled: !cfgUi.loaded || cfgUi.saving ||
          fields.some(([key]) => key.startsWith('rate') ? currencyPending || !validPrice(cfgUi[key]) : !validNumber(cfgUi[key])),
          onClick: submit }, t(saveLabel)))
        const limitFields = [['timeoutMs', 'timeout'], ['maxCandidates', 'candidates'], ['dailyCalls', 'dailyCalls'], ['dailyBudget', 'dailyBudget']]
        const limitControls = controls(limitFields, 'saveLimits', () => saveRuntimeConfig(
          Object.fromEntries(limitFields.map(([key]) => [key, Number(cfgUi[key])]))))
        const rateFields = [['rateInput', 'pricingInput'], ['rateOutput', 'pricingOutput'], ['rateCache', 'pricingCacheRead']]
        const rateControls = controls(rateFields, 'pricingSave', () => saveRuntimeConfig({ modelRate: {
          provider: cfgUi.provider, model: cfgUi.model, prices: rateFields.map(([key]) => Number(cfgUi[key])),
        } }))
        const refCandidates = Array.isArray(cfgUi.refCandidates) ? cfgUi.refCandidates : []
        const refSelected = refCandidates.find(c => c && c.id === cfgUi.refSelectedId) || null
        const refQuery = cfgUi.refQuery || ''
        const fmtPrice = n => '$' + (Number.isInteger(n) ? String(n) : String(Number(n.toFixed(4))))
        const refTime = cfgUi.refFetchedAt ? new Date(cfgUi.refFetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
        const refValueText = refSelected
          ? `${refSelected.name && refSelected.name !== refSelected.id ? refSelected.name + ' · ' : ''}${refSelected.id} · ${t('pricingInput')} ${fmtPrice(refSelected.prompt)} · ${t('pricingOutput')} ${fmtPrice(refSelected.completion)}${refSelected.cacheRead != null ? ' · ' + t('pricingCacheRead') + ' ' + fmtPrice(refSelected.cacheRead) : ''} / 1M`
          : cfgUi.refSearching ? t('refPriceLoading')
            : refQuery.trim() ? t('refPriceNoMatch') : t('refPriceEmpty')
        const refKeywordsText = Array.isArray(cfgUi.refKeywords) && cfgUi.refKeywords.length
          ? t('refPriceMatchedKeywords') + ': ' + cfgUi.refKeywords.join(' · ') : ''
        const refNote = [
          t('refPriceSource') + (refTime ? ' · ' + refTime : '') + (cfgUi.refStale ? ' · ' + t('refPriceStale') : ''),
          t('refPriceHint'),
          refKeywordsText,
          cfgUi.refError ? t(cfgUi.refError) : '',
        ].filter(Boolean).join(' ')
        const fillReference = (target) => {
          if (!refSelected || cfgUi.saving) return
          const factor = currencySymbol === '$' ? 1 : cfgUi.fxRate
          if (!(factor > 0)) return
          const conv = value => currencySymbol === '$' ? String(value) : formatConvertedPrice(Number(value) * factor)
          const input = conv(refSelected.prompt)
          const output = conv(refSelected.completion)
          const cache = conv(refSelected.cacheRead != null ? refSelected.cacheRead : refSelected.prompt)
          if (target === 'general') {
            editField('priceInputPerM', input)
            editField('priceOutputPerM', output)
            editField('priceCacheReadPerM', cache)
          } else {
            if (currencyPending) return
            editField('rateInput', input)
            editField('rateOutput', output)
            editField('rateCache', cache)
          }
        }
        const refControls = h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', justifyContent: 'flex-end', maxWidth: '100%', flex: '1 1 260px' } },
          h('input', {
            type: 'search', className: 'dsh-ca-input dsh-ca-ref-query', 'aria-label': t('refPriceSearchLabel'),
            placeholder: t('refPriceSearchPlaceholder'), value: refQuery, disabled: !cfgUi.loaded,
            onChange: ev => {
              const value = String(ev?.target?.value ?? '')
              patchConfigUi({ refQuery: value, refQueryCustom: true, refSelectedId: '' })
              scheduleReferenceSearch(value, cfgUi.provider)
            },
            onKeyDown: ev => {
              if (ev?.key === 'Enter') {
                ev.preventDefault?.()
                cancelReferenceSearchTimer()
                void searchReferencePrices(cfgUi.refQuery, cfgUi.provider)
              }
            },
            style: { ...inputStyle, flex: '1 1 160px', minWidth: '150px', maxWidth: '280px', cursor: 'text' },
          }),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-ref-search', style: btnStyle,
            disabled: !cfgUi.loaded || cfgUi.refSearching || !refQuery.trim(),
            onClick: () => { cancelReferenceSearchTimer(); void searchReferencePrices(cfgUi.refQuery, cfgUi.provider) },
          }, t('refPriceSearch')),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-ref-refresh', style: btnStyle,
            disabled: cfgUi.refLoading || cfgUi.refSearching, onClick: () => { void refreshReferencePrices() },
          }, t('refPriceRefresh')),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-ref-apply', style: btnStyle,
            disabled: !refSelected || !cfgUi.loaded || cfgUi.saving || (currencySymbol === '¥' && !cfgUi.fxRate), onClick: () => fillReference('general'),
          }, t('refPriceApply')),
          cfgUi.provider !== 'auto' && cfgUi.model !== 'auto'
            ? h('button', {
              type: 'button', className: 'dsh-ca-btn dsh-ca-ref-apply-model', style: btnStyle,
              disabled: !refSelected || !cfgUi.loaded || cfgUi.saving || currencyPending || (currencySymbol === '¥' && !cfgUi.fxRate), onClick: () => fillReference('model'),
            }, t('refPriceApplyModel'))
            : null,
        )
        const refCandidateList = !cfgUi.refSearching && refCandidates.length
          ? h('div', {
            className: 'dsh-ca-ref-candidates', role: 'radiogroup', 'aria-label': t('refPriceCandidates'),
            style: { display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' },
          }, refCandidates.map(c => {
            const active = c.id === cfgUi.refSelectedId
            return h('button', {
              key: c.id, type: 'button', role: 'radio', 'aria-checked': active,
              className: 'dsh-ca-ref-candidate' + (active ? ' dsh-ca-ref-candidate-active' : ''),
              onClick: () => patchConfigUi({ refSelectedId: c.id }),
              style: {
                display: 'block', width: '100%', textAlign: 'left', padding: '6px 8px', borderRadius: '8px',
                border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
                background: active ? 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.14))' : 'transparent',
                color: 'var(--dsw-alias-label-primary, inherit)', font: 'inherit', fontSize: '12px', lineHeight: '18px', cursor: 'pointer',
              },
            },
              h('span', { style: { display: 'block', fontWeight: 500 } }, c.name && c.name !== c.id ? c.name : c.id),
              h('span', { style: { display: 'block', color: 'var(--dsw-alias-label-secondary, inherit)' } },
                c.id + ' · ' + t('pricingInput') + ' ' + fmtPrice(c.prompt) + ' · ' + t('pricingOutput') + ' ' + fmtPrice(c.completion) +
                (c.cacheRead != null ? ' · ' + t('pricingCacheRead') + ' ' + fmtPrice(c.cacheRead) : '') + ' / 1M'),
            )
          }))
          : null
        const refRow = h('div', {
          className: 'dsh-ca-row dsh-ca-ref-row',
          style: { display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px 0', borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))' },
        },
          h('div', { style: { display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px' } },
            h('div', { style: { ...SETTINGS_STYLE.rowText, flex: '1 1 220px' } },
              h('span', { className: 'dsh-ca-row-title', style: SETTINGS_STYLE.rowTitle }, t('refPriceTitle')),
              h('span', { className: 'dsh-ca-ref-value dsh-ca-row-desc', style: { ...SETTINGS_STYLE.rowDesc, color: 'var(--dsw-alias-label-primary, inherit)' } }, refValueText),
              h('span', { className: 'dsh-ca-row-desc', style: SETTINGS_STYLE.rowDesc }, refNote),
            ),
            refControls,
          ),
          refCandidateList,
        )
        const modelSection = h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-model-group', style: SETTINGS_STYLE.group },
          h('h3', { className: 'dsh-ca-group-title', style: SETTINGS_STYLE.groupTitle }, t('modelGroup')),
          h('div', { className: 'dsh-ca-card', style: SETTINGS_STYLE.card },
            row(t('modelSelectLabel'), t('modelSelectDesc'), modelControl, true),
            row(t('strategy'), t((cfgUi.strategy || 'balanced') + 'Hint'), h('select', {
              className: 'dsh-ca-select dsh-ca-strategy', 'aria-label': t('strategy'),
              value: cfgUi.strategy || 'balanced', disabled: !cfgUi.loaded || cfgUi.saving,
              style: inputStyle, onChange: ev => saveRuntimeConfig({ strategy: ev.target.value }),
            }, ['fast', 'balanced', 'deep'].map(key => h('option', { key, value: key }, t(key)))), false),
            row(t('reasoningEffortLabel'), cfgUi.strategy === 'deep' ? t('deepEffort') : t('reasoningEffortDesc'), h('select', {
              className: 'dsh-ca-select dsh-ca-effort-select', 'aria-label': t('reasoningEffortLabel'),
              value: cfgUi.reasoningEfforts.includes(cfgUi.reasoningEffort) ? cfgUi.reasoningEffort : 'auto',
              disabled: !cfgUi.loaded || cfgUi.saving,
              style: inputStyle,
              onChange: ev => saveRuntimeConfig({ reasoningEffort: String(ev?.target?.value ?? 'auto') }),
            }, cfgUi.reasoningEfforts.map(key => h('option', { key, value: key },
              key === 'auto' && cfgUi.strategy === 'deep' ? t('deepAuto') : t('reasoningEffort' + key.charAt(0).toUpperCase() + key.slice(1))))), false),
            row(t('policy'), '', h('select', {
              'aria-label': t('policy'), value: cfgUi.fallback, disabled: !cfgUi.loaded || cfgUi.saving,
              style: inputStyle, onChange: ev => saveRuntimeConfig({ fallback: ev.target.value }),
            }, ['strict', 'same', 'any'].map(key => h('option', { key, value: key }, t(key)))), false),
            ),
        )
        const billingSection = h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-billing-group', style: SETTINGS_STYLE.group },
          h('h3', { style: SETTINGS_STYLE.groupTitle }, t('billingGroup')),
          h('div', { className: 'dsh-ca-card', style: SETTINGS_STYLE.card },
            refRow,
            row(pricingTitle, pricingDescNode, pricingControl, false),
            cfgUi.provider !== 'auto' && cfgUi.model !== 'auto'
              ? row(t('modelRate'), t('rateHint'), rateControls, false) : null,
            row(t('limits') + ' · ' + currencySymbol,
              (cfgUi.strategy === 'fast' ? t('fastLimit') + ' ' : '') + t('limitHint'), limitControls, false),
            renderDailyUsage(h, t, liveStats, statsError, SETTINGS_STYLE.note),
          ),
          ...(cfgUi.savedMessage ? [h('p', { key: 'cfg-saved', className: 'dsh-ca-note dsh-ca-cfg-saved', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-brand-primary, #4d6bfe)' } }, cfgUi.savedMessage)] : []),
          ...(cfgUi.error ? [h('p', { key: 'cfg-err', className: 'dsh-ca-note dsh-ca-cfg-error', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-state-error-primary, #c0392b)' } }, t(cfgUi.error))] : []),
          cfgUi.error === 'configLoadError' ? h('button', {
            type: 'button', style: btnStyle, onClick: () => loadConfigView(),
          }, t('retryConfig')) : null,
        )
        return h('div', { className: 'dsh-ca-page', style: SETTINGS_STYLE.page },
          cfgUi.disablePending ? h('p', { role: 'status' }, t('disablePending')) : null,
          cfgUi.syncFailed ? h('button', { type: 'button', onClick: retrySettings }, t('syncError')) : null,
          cfgUi.readError ? h('p', { role: 'alert' }, t('CONFIG_READ_FAILED')) : null,
          cfgUi.recoveryError ? h('p', { role: 'alert' }, t(cfgUi.recoveryError)) : null,
          cfgUi.readError || liveStats?.storage?.readError ? h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button', { type: 'button', style: btnStyle, disabled: cfgUi.recovering, onClick: () => recoverStorage() }, t('retryStorage')),
            cfgUi.readError ? h('button', {
              type: 'button', style: btnStyle, disabled: cfgUi.recovering,
              onClick: () => cfgUi.confirmReset === 'config' ? recoverStorage('config') : patchConfigUi({ confirmReset: 'config' }),
            }, t(cfgUi.confirmReset === 'config' ? 'confirmBackupReset' : 'backupReset')) : null,
          ) : null,
          h('h2', { className: 'dsh-ca-title', style: SETTINGS_STYLE.title }, t('settingsTitle')),
          h('nav', { 'aria-label': t('jumpNav'), style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
            ...[['general', 'settingsGroup'], ['model', 'modelGroup'], ['billing', 'billingGroup'], ['stats', 'qualityNav']].map(([group, label]) =>
              h('button', {
                key: group, type: 'button', className: 'dsh-ca-btn', style: btnStyle,
                onClick: ev => {
                  const target = ev.currentTarget.closest('.dsh-ca-page').querySelector('.dsh-ca-' + group + '-group')
                  target.focus({ preventScroll: true })
                  target.scrollIntoView({ block: 'start' })
                },
              }, t(label)))),
          h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-general-group', style: SETTINGS_STYLE.group },
            h('h3', { className: 'dsh-ca-group-title', style: SETTINGS_STYLE.groupTitle }, t('settingsGroup')),
            h('div', { className: 'dsh-ca-card', style: SETTINGS_STYLE.card },
              row(t('settingsEnableLabel'), t('settingsEnableDesc'), switchButton(on, t('settingsEnableLabel'), () => setEnabled(!enabled)), true),
              row(t('settingsEscLabel'), t('settingsEscDesc'), switchButton(current.escDismiss, t('settingsEscLabel'), () => setPref('escDismiss', !prefs.escDismiss)), false),
              row(t('settingsOpenLabel'), t('settingsOpenDesc'), switchButton(current.openSession !== false, t('settingsOpenLabel'), () => setPref('openSession', !(prefs.openSession !== false))), false),
              row(t('settingsTurnsLabel'), t('settingsTurnsDesc'), turnsControl, false),
              row(t('settingsMemoryLabel'), t('settingsMemoryDesc'), switchButton(current.memory === true, t('settingsMemoryLabel'), () => setPref('memory', prefs.memory !== true)), false),
              row(t('redactSecretsLabel'), t('redactSecretsDesc'), !cfgUi.loaded ? h('button', { role: 'switch', disabled: true, 'aria-label': t('redactionUnknown') }, t('redactionUnknown')) : switchButton(cfgUi.redactSecrets !== false, t('redactSecretsLabel'), () => saveRuntimeConfig({ redactSecrets: cfgUi.redactSecrets === false })), false),
              row(t('personalization'), t('personalizationHint'),
                switchButton(Boolean(cfgUi.personalization), t('personalization'),
                  () => saveRuntimeConfig({ personalization: !configUi.personalization }),
                  !cfgUi.loaded || cfgUi.saving || cfgUi.recovering || !profile || Boolean(profile.readError && !cfgUi.personalization)), false),
              cfgUi.editingPreferences && cfgUi.error
                ? h('p', { role: 'alert', style: SETTINGS_STYLE.note }, t(cfgUi.error)) : null,
              profile && (profile.readError || profile.lastSaveError || !profile.persistent)
                ? h('p', { role: 'status', style: SETTINGS_STYLE.note }, t(profile.readError ? 'preferencesUnreadable'
                  : profile.lastSaveError ? 'preferencesWriteFailed' : 'preferencesTemporary')) : null,
              profileDetails,
            ),
          ),
          modelSection,
          billingSection,
          statsSection,
          h('p', { className: 'dsh-ca-note', style: SETTINGS_STYLE.note }, t('settingsNote')),
        )
      }
    }

    function SettingsIcon(props) {
      const size = props && Number.isFinite(props.size) ? props.size : 16
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round', style: { display: 'block' },
      },
        h('path', { d: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' }),
        h('path', { d: 'M13 8H7' }),
        h('path', { d: 'M17 12H7' }),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const locale = ctx.locale
        const t = locale.bind(NS)

        ctx.effect(() => locale.register(NS, 'zh', ZH))
        ctx.effect(() => locale.register(NS, 'en', EN))

        ctx.effect(() => {
          const unmountStyle = mountSharedStyle()
          runtime.ctx = ctx
          runtime.t = t
          const onStorage = (event) => {
            if (event.key === PRIVACY_SIGNAL && event.newValue === '1') {
              for (const refresh of privacyReaders) refresh()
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
          sendSettings()
          return () => {
            unmountStyle()
            disarmStatsReset()
            cancelReferenceSearchTimer()
            clearTimeout(preferenceResetTimer)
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
            unconfirmedPrivacy.clear()
            privacyReaders.clear()
            privacyErrors.clear()
            drafts.clear()
            statsTag = ''
            configTag = ''
            savedCurrency = null
            savedFields = {}
            configBase = {}
            draftRate = 0
            configRequest++
            pollOwners.clear()
            dismissed.clear()
            runtime.ctx = null
            runtime.t = null
            disposeAllGhosts()
            ghostRegistrations.clear()
            ghostDom.clear()
            ghostActive = false
            suggestions.clear()
            generatingSessions.clear()
            issues.clear()
            mutedIssues.clear()
            notifySug()
          }
        })

        // Dynamic per-session placeholder entries follow the declaration
        // lifetime of conversation.input.placeholder: registered when needed
        // while the slot exists, disposed on collapse, and re-registered for
        // any still-needed session when the declaration comes back.
        ctx.slots.inject('conversation.input.placeholder', () => {
          ghostEpoch += 1
          const epoch = ghostEpoch
          ghostActive = true
          syncGhosts()
          return () => {
            disposeAllGhosts(epoch)
            if (ghostEpoch === epoch) ghostActive = false
          }
        })

        // Global Tab / Esc handling, active only over a composer that is
        // currently showing one of our ghost suggestions.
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
              if (!prefs.escDismiss) return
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

        const ToggleEntry = makeToggle(t)
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left', id: 'composer-autocomplete-toggle', order: 21,
        }, ToggleEntry))

        const SettingsPage = makeSettings(t)
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'composer-autocomplete', order: 5,
          label: () => t('settingsNav'), locale: NS,
        }, SettingsPage))
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon', id: 'composer-autocomplete', order: 5,
          label: () => t('settingsNav'), locale: NS,
        }, SettingsIcon))
        // Bundle detail page (the Plugins page the user lands on after picking
        // the bundle): render the same switches directly there, between the
        // short bundle detail and the component rows — no drill-down into the
        // row page and no scrolling past the README to find them.
        const BundleConfig = (props) => (props && props.view === 'page' ? h(SettingsPage, null) : null)
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: 'dsh-autocomplete-desktop', locale: NS,
        }, BundleConfig))
      },
    }
  },
})
