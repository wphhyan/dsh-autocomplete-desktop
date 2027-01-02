export function makeSettings({
  React, t, SETTINGS_STYLE, VARIANT_KEY_RE, CONTEXT_TURNS_MIN, CONTEXT_TURNS_MAX, renderStats,
  useEnabled, usePrefs, useStatsUi, useConfigUi, useStats,
  getEnabled, getPrefs, getConfigUi, getStatsUi,
  setEnabled, setPref, setContextTurns,
  loadStatsView, loadConfigView, loadModelsView, saveRuntimeConfig, editField,
  testModelConnection, abortModelTest, formatPredictionError,
  recoverStorage, resetPreferences, retrySettings,
  setStatsScope, armStatsReset, disarmStatsReset, requestStatsReset, exportStatsJson,
  patchConfigUi, clearPreferenceResetTimer,
}) {
  const h = React.createElement
  const { useEffect } = React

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
        void loadConfigView(initialized)
        if (!initialized) {
          initialized = true
          void loadModelsView(false)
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
        clearPreferenceResetTimer()
        abortModelTest?.()
        patchConfigUi({ confirmPreferences: false, resetNotice: '', testResult: null })
      }
    }, [])

    // A real, visible pill switch: track + thumb + state word, all as
    // elements with inline styles so nothing depends on CSS pseudo-elements.
    const switchButton = (checked, label, onClick, disabled = false, stateText = null, busy = false) => h('button', {
      type: 'button', role: 'switch', 'aria-checked': checked, 'aria-label': label + '：' + (stateText ?? (checked ? t('switchOn') : t('switchOff'))),
      ...(busy ? { 'aria-busy': true } : null),
      className: 'dsh-ca-switch', onClick, disabled, style: SETTINGS_STYLE.switch,
    },
      h('span', {
        key: 'track', className: 'dsh-ca-switch-track', 'aria-hidden': true,
        style: {
          ...SETTINGS_STYLE.track,
          background: checked
            ? 'var(--dsw-alias-brand-primary, #4d6bfe)'
            : 'var(--dsw-alias-border-l2, rgba(128,128,128,.45))',
        },
      },
        h('span', {
          key: 'thumb', className: 'dsh-ca-switch-thumb',
          style: {
            ...SETTINGS_STYLE.thumb,
            background: 'var(--dsw-alias-bg-layer-1, #ffffff)',
            transform: checked ? 'translateX(18px)' : 'translateX(0px)',
          },
        }),
      ),
      h('span', { key: 'state', className: 'dsh-ca-switch-state', style: SETTINGS_STYLE.state }, stateText ?? (checked ? t('switchOn') : t('switchOff'))),
    )

    const turnsControl = h('div', {
      role: 'radiogroup', 'aria-label': t('settingsTurnsLabel'),
      className: 'dsh-ca-seg', style: SETTINGS_STYLE.segments,
    }, Array.from({ length: CONTEXT_TURNS_MAX - CONTEXT_TURNS_MIN + 1 }, (_, i) => i + CONTEXT_TURNS_MIN).map((n) => {
      const active = current.contextTurns === n
      return h('button', {
        key: n, type: 'button', role: 'radio', 'aria-checked': active,
        'aria-label': t('settingsTurnsLabel') + ' ' + n,
        className: 'dsh-ca-seg-btn',
        onClick: () => setContextTurns(n),
        style: { ...SETTINGS_STYLE.segment, ...(active ? SETTINGS_STYLE.segmentActive : null) },
      }, String(n) + t('turnUnit'))
    }))

    const row = (label, desc, control, first) => h('div', {
      className: 'dsh-ca-row',
      style: {
        ...SETTINGS_STYLE.row,
        ...(first ? null : { borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))' }),
      },
    },
      h('div', { className: 'dsh-ca-row-text', style: SETTINGS_STYLE.rowText },
        h('span', { className: 'dsh-ca-row-title', style: SETTINGS_STYLE.rowTitle }, label),
        h('span', { className: 'dsh-ca-row-desc', style: SETTINGS_STYLE.rowDesc }, desc),
      ),
      h('div', { className: 'dsh-ca-row-control', style: SETTINGS_STYLE.rowControl }, control),
    )

    const onReset = () => {
      if (getStatsUi().resetArmed) {
        disarmStatsReset()
        void requestStatsReset()
      } else {
        armStatsReset()
      }
    }

    const statsSection = renderStats({
      React, t, ui, liveStats, statsError, SETTINGS_STYLE, VARIANT_KEY_RE, setStatsScope, onReset, onExport: exportStatsJson,
    })

    // ---- model, strategy & runtime limits section ---------------------------
    const selectValue = cfgUi.provider === 'auto' || cfgUi.model === 'auto'
      ? 'auto' : cfgUi.provider + '\u0000' + cfgUi.model
    const modelOptions = [{ value: 'auto', label: t('modelAutoOption') }]
    const seen = new Set(['auto'])
    for (const m of cfgUi.models) {
      const id = m.id ?? m.model
      const value = m.provider + '\u0000' + id
      if (seen.has(value)) continue
      seen.add(value)
      modelOptions.push({ value, label: m.name && m.name !== id ? m.name + ' (' + m.provider + '/' + id + ')' : m.provider + '/' + id })
    }
    if (!seen.has(selectValue)) modelOptions.push({ value: selectValue, label: cfgUi.provider + '/' + cfgUi.model })

    const inputStyle = {
      height: '28px', padding: '0 8px', borderRadius: '8px',
      border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
      background: 'var(--dsw-alias-bg-layer-1, transparent)',
      color: 'var(--dsw-alias-label-primary, inherit)', font: 'inherit', fontSize: '12px',
    }
    const btnStyle = {
      height: '28px', padding: '0 10px', borderRadius: '8px',
      border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
      background: 'transparent', color: 'var(--dsw-alias-label-primary, inherit)',
      font: 'inherit', fontSize: '12px', cursor: 'pointer',
    }
    const modelControl = h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
      h('select', {
        'aria-label': t('modelSelectLabel'),
        className: 'dsh-ca-select dsh-ca-model-select',
        value: selectValue,
        disabled: !cfgUi.loaded || cfgUi.saving,
        onChange: (ev) => {
          const val = String(ev?.target?.value || 'auto')
          if (val === 'auto') { void saveRuntimeConfig({ provider: 'auto', model: 'auto' }); return }
          const sep = val.indexOf('\u0000')
          if (sep > 0) void saveRuntimeConfig({ provider: val.slice(0, sep), model: val.slice(sep + 1) })
        },
        style: { ...inputStyle, maxWidth: '240px' },
      }, modelOptions.map((opt) => h('option', { key: opt.value, value: opt.value }, opt.label))),
      h('button', {
        type: 'button', className: 'dsh-ca-btn dsh-ca-models-refresh',
        disabled: cfgUi.saving,
        onClick: () => { void loadModelsView(true) },
        style: btnStyle,
      }, t('modelRefresh')),
      h('button', {
        type: 'button', className: 'dsh-ca-btn dsh-ca-model-test',
        disabled: !cfgUi.loaded || cfgUi.saving || cfgUi.testing,
        onClick: () => { void testModelConnection() },
        style: btnStyle,
      }, t(cfgUi.testing ? 'modelTesting' : 'modelTest')),
    )

    const validInteger = (value, min, max) => {
      const s = String(value ?? '').trim()
      if (!s) return false
      const n = Number(s)
      return Number.isInteger(n) && n >= min && n <= max
    }
    const limitBounds = { timeoutMs: [100, 120000], maxCandidates: [1, 4] }
    const limitFields = [['timeoutMs', 'timeout'], ['maxCandidates', 'candidates']]
    const limitsValid = limitFields.every(([key]) => validInteger(cfgUi[key], limitBounds[key][0], limitBounds[key][1]))

    const limitControls = h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
      ...limitFields.map(([key, label]) => h('label', {
        key, style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--dsw-alias-label-secondary, inherit)' },
      },
        h('span', null, t(label)),
        h('input', {
          type: 'number', min: limitBounds[key][0], max: limitBounds[key][1], step: '1',
          'aria-label': t(label),
          className: 'dsh-ca-input dsh-ca-price-' + key,
          value: cfgUi[key] ?? '',
          disabled: !cfgUi.loaded || cfgUi.saving,
          onChange: ev => editField(key, String(ev?.target?.value ?? '')),
          style: { ...inputStyle, width: key === 'timeoutMs' ? '72px' : '54px' },
        }),
      )),
      h('button', {
        type: 'button', className: 'dsh-ca-btn dsh-ca-limits-save', style: btnStyle,
        disabled: !cfgUi.loaded || cfgUi.saving || !limitsValid,
        onClick: () => saveRuntimeConfig(Object.fromEntries(limitFields.map(([key]) => [key, Number(cfgUi[key])]))),
      }, t('saveLimits')),
    )

    const profile = cfgUi.preferences
    const pctText = v => v == null ? '—' : Math.round(v * 100) + '%'
    const profileDetails = profile && h('details', {
      className: 'dsh-ca-preferences',
      style: { padding: '10px 0 14px', borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))' },
    },
      h('summary', { style: { cursor: 'pointer', fontSize: '12px', fontWeight: 500 } },
        t('preferencesSummary') + ' · ' + profile.samples + ' ' + t(profile.samples === 1 && t('profileLanguage') === 'en' ? 'preferencesSample' : 'preferencesSamples')),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '10px', fontSize: '12px' } },
        h('div', { style: SETTINGS_STYLE.rowDesc }, [
          t('meanLength') + ' ' + (profile.meanLength != null ? Number(profile.meanLength).toFixed(1) : '—'),
          t('shortRate') + ' ' + pctText(profile.shortRate),
          t('questionRate') + ' ' + pctText(profile.questionRate),
          t('punctuationRate') + ' ' + pctText(profile.punctuationRate),
        ].join(' · ')),
        h('div', { style: SETTINGS_STYLE.rowDesc },
          cfgUi.personalization && !profile.readError && !profile.lastSaveError
            ? (profile.hints?.[t('profileLanguage')] || t('styleThreshold'))
            : t('stylePaused')),
        h('div', { style: SETTINGS_STYLE.rowDesc },
          t('lengthFeedback') + ': ' + ['short', 'medium', 'long'].map(k => {
            const b = profile.byLength?.[k] || { resolved: 0, effective: 0, rewritten: 0 }
            return t('length_' + k) + ' ' + b.resolved + ' / ' + b.effective + ' / ' + b.rewritten
          }).join(' · ')),
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' } },
          h('span', { style: { ...SETTINGS_STYLE.rowDesc, flex: '1 1 220px', minWidth: 0 } }, t('preferencesClearHint')),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-reset-preferences', style: { ...btnStyle, marginLeft: 'auto' },
            disabled: cfgUi.saving || cfgUi.recovering, onClick: resetPreferences,
          }, t(cfgUi.confirmPreferences ? 'preferencesConfirm' : 'preferencesClear')),
        ),
        cfgUi.resetNotice && h('div', { role: 'status', style: SETTINGS_STYLE.rowDesc }, t(cfgUi.resetNotice)),
      ),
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
        row(t('limits'), (cfgUi.strategy === 'fast' ? t('fastLimit') + ' ' : '') + t('limitHint'), limitControls, false),
      ),
      ...(cfgUi.testResult ? [(() => {
        const res = cfgUi.testResult
        if (res.ok) {
          const route = res.resolved?.provider && res.resolved?.model ? res.resolved.provider + '/' + res.resolved.model : ''
          const statusText = res.outcome === 'ABSTAIN' ? t('modelTestAbstain') : t('modelTestOk')
          const parts = ['✓ ' + statusText]
          if (route) parts.push(route)
          if (res.latencyMs != null) parts.push(res.latencyMs + ' ms')
          if (res.preview) parts.push('“' + res.preview + '”')
          return h('p', { key: 'cfg-test', role: 'status', className: 'dsh-ca-note dsh-ca-test-result', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-brand-primary, #4d6bfe)' } }, parts.join(' · '))
        }
        const errText = res.error === 'modelTestFailed' ? t('modelTestFailed') : formatPredictionError(res)
        return h('p', { key: 'cfg-test', role: 'alert', className: 'dsh-ca-note dsh-ca-test-result', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-state-error-primary, #c0392b)' } }, '⚠ ' + errText)
      })()] : []),
      ...(cfgUi.savedMessage ? [h('p', { key: 'cfg-saved', className: 'dsh-ca-note dsh-ca-cfg-saved', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-brand-primary, #4d6bfe)' } }, cfgUi.savedMessage)] : []),
      ...(cfgUi.error ? [h('p', { key: 'cfg-err', className: 'dsh-ca-note dsh-ca-cfg-error', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-state-error-primary, #c0392b)' } }, t(cfgUi.error))] : []),
      cfgUi.error === 'configLoadError' ? h('button', {
        type: 'button', style: { ...btnStyle, alignSelf: 'flex-end' }, onClick: () => loadConfigView(),
      }, t('retryConfig')) : null,
    )

    return h('div', { className: 'dsh-ca-page', style: SETTINGS_STYLE.page },
      cfgUi.disablePending ? h('p', { role: 'status' }, t('disablePending')) : null,
      cfgUi.syncFailed ? h('button', { type: 'button', style: { ...btnStyle, alignSelf: 'flex-end' }, onClick: retrySettings }, t('syncError')) : null,
      cfgUi.readError ? h('p', { role: 'alert' }, t('CONFIG_READ_FAILED')) : null,
      cfgUi.recoveryError ? h('p', { role: 'alert' }, t(cfgUi.recoveryError)) : null,
      cfgUi.readError || liveStats?.storage?.readError ? h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
        h('button', { type: 'button', style: btnStyle, disabled: cfgUi.recovering, onClick: () => recoverStorage() }, t('retryStorage')),
        cfgUi.readError ? h('button', {
          type: 'button', style: btnStyle, disabled: cfgUi.recovering,
          onClick: () => cfgUi.confirmReset === 'config' ? recoverStorage('config') : patchConfigUi({ confirmReset: 'config' }),
        }, t(cfgUi.confirmReset === 'config' ? 'confirmBackupReset' : 'backupReset')) : null,
      ) : null,
      h('div', { className: 'dsh-ca-header', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' } },
        h('h2', { className: 'dsh-ca-title', style: SETTINGS_STYLE.title }, t('settingsTitle')),
        h('nav', { 'aria-label': t('jumpNav'), className: 'dsh-ca-jump-nav', style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginLeft: 'auto', justifyContent: 'flex-end' } },
          ...[['general', 'settingsGroup'], ['model', 'modelGroup'], ['stats', 'qualityNav']].map(([group, label]) =>
            h('button', {
              key: group, type: 'button', className: 'dsh-ca-btn', style: btnStyle,
              onClick: ev => {
                const target = ev.currentTarget.closest('.dsh-ca-page').querySelector('.dsh-ca-' + group + '-group')
                target.focus({ preventScroll: true })
                target.scrollIntoView({ block: 'start' })
              },
            }, t(label)))),
      ),
      h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-general-group', style: SETTINGS_STYLE.group },
        h('h3', { className: 'dsh-ca-group-title', style: SETTINGS_STYLE.groupTitle }, t('settingsGroup')),
        h('div', { className: 'dsh-ca-card', style: SETTINGS_STYLE.card },
          row(t('settingsEnableLabel'), t('settingsEnableDesc'), switchButton(on, t('settingsEnableLabel'), () => setEnabled(!getEnabled())), true),
          row(t('settingsEscLabel'), t('settingsEscDesc'), switchButton(current.escDismiss, t('settingsEscLabel'), () => setPref('escDismiss', !getPrefs().escDismiss)), false),
          row(t('settingsOpenLabel'), t('settingsOpenDesc'), switchButton(current.openSession !== false, t('settingsOpenLabel'), () => setPref('openSession', !(getPrefs().openSession !== false))), false),
          row(t('settingsTurnsLabel'), t('settingsTurnsDesc'), turnsControl, false),
          row(t('settingsMemoryLabel'), t('settingsMemoryDesc'), switchButton(current.memory === true, t('settingsMemoryLabel'), () => setPref('memory', getPrefs().memory !== true)), false),
          row(t('redactSecretsLabel'), t('redactSecretsDesc'), !cfgUi.loaded
            ? switchButton(false, t('redactSecretsLabel'), () => {}, true, t('redactionUnknown'), !cfgUi.error)
            : switchButton(cfgUi.redactSecrets !== false, t('redactSecretsLabel'), () => saveRuntimeConfig({ redactSecrets: cfgUi.redactSecrets === false })), false),
          row(t('personalization'), t('personalizationHint'),
            switchButton(Boolean(cfgUi.personalization), t('personalization'),
              () => saveRuntimeConfig({ personalization: !getConfigUi().personalization }),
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
      statsSection,
      h('p', { className: 'dsh-ca-note', style: SETTINGS_STYLE.note }, t('settingsNote')),
    )
  }
}
