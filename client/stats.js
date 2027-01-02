export function buildSanitizedStatsExport(liveStats) {
  if (!liveStats || typeof liveStats !== 'object') return null
  const numKeys = [
    'displayRate', 'callsPer1000Shown', 'displaySaved', 'shown', 'tabs', 'unseen', 'dispatched',
    'displayP50', 'displayP95', 'predictions', 'modelCalls', 'abstainRate', 'timeoutRate', 'errorRate',
    'acceptedUnchanged', 'acceptedEdited', 'ignored', 'dropped', 'resolved',
    'adoptionRate', 'unchangedRate', 'editedRate', 'ignoredRate', 'savedChars', 'avgLatencyMs', 'redactions',
  ]
  const pickBucket = (row, extraKeys = []) => {
    if (!row || typeof row !== 'object') return null
    const out = {}
    for (const k of extraKeys) if (typeof row[k] === 'string') out[k] = row[k]
    for (const k of numKeys) if (k in row) out[k] = row[k]
    if (row.outcomes && typeof row.outcomes === 'object') {
      out.outcomes = {}
      for (const k of ['PREDICTED', 'ABSTAIN', 'TIMEOUT', 'ERROR']) out.outcomes[k] = Number(row.outcomes[k]) || 0
    }
    if (row.tokens && typeof row.tokens === 'object') {
      out.tokens = {}
      for (const k of ['input', 'output', 'cacheRead', 'cacheWrite', 'callsWithUsage']) out.tokens[k] = Number(row.tokens[k]) || 0
    }
    if (row.quality && typeof row.quality === 'object') {
      const q = row.quality
      out.quality = {}
      for (const k of ['resolved', 'effective', 'accepted', 'rewritten', 'unmeasured', 'retainedChars', 'effectiveRate', 'rewriteRate', 'meanRetention', 'onTime', 'late', 'timingSamples', 'onTimeRate', 'predictions', 'classified']) {
        if (k in q) out.quality[k] = q[k]
      }
      if (q.reasons && typeof q.reasons === 'object') {
        out.quality.reasons = {}
        for (const k of ['local', 'model', 'filtered', 'empty', 'truncated']) out.quality.reasons[k] = Number(q.reasons[k]) || 0
      }
      if (q.filterRules && typeof q.filterRules === 'object') {
        out.quality.filterRules = {}
        for (const [k, v] of Object.entries(q.filterRules)) out.quality.filterRules[k] = Number(v) || 0
      }
    }
    return out
  }
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    promptVersion: liveStats.promptVersion ?? null,
    today: pickBucket(liveStats.today, ['date']),
    totals: pickBucket(liveStats.totals),
    variants: Array.isArray(liveStats.variants) ? liveStats.variants.map(v => pickBucket(v, ['key'])).filter(Boolean) : [],
    models: Array.isArray(liveStats.models) ? liveStats.models.map(m => pickBucket(m, ['key', 'label'])).filter(Boolean) : [],
  }
}

export function renderStats({
  React, t, ui, liveStats, statsError, SETTINGS_STYLE, VARIANT_KEY_RE, setStatsScope, onReset, onExport,
}) {
  const h = React.createElement
  // ---- prediction quality panel (today + per-variant breakdown) ----
  const pct = (rate) => (typeof rate === 'number' && Number.isFinite(rate) ? (rate * 100).toFixed(1) + '%' : '—')
  const fmtMs = (value) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value) + ' ms' : '—')
  const formatVariant = (key) => {
    const m = VARIANT_KEY_RE.exec(String(key || ''))
    if (!m) return String(key || '')
    const styled = m[3].endsWith('.style')
    const promptVer = styled ? m[3].slice(0, -6) : m[3]
    return t(m[4] || 'balanced') + ' · ' + t('variantTurns') + ' ' + m[1] + ' · ' + (m[2] === 'on' ? t('memoryOn') : t('memoryOff')) + ' · ' + promptVer + (styled ? ' · ' + t('styleTag') : '')
  }
  const activeBucket = liveStats
    ? (ui.scope === 'totals' ? (liveStats.totals || liveStats.today || null) : (liveStats.today || null))
    : null
  const statCell = (key, label, value) => h('div', {
    key, className: 'dsh-ca-stat',
    style: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 },
  },
    h('span', { key: 'label', style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' } }, label),
    h('span', { key: 'value', style: { fontSize: '18px', lineHeight: '26px', fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)', overflowWrap: 'anywhere' } }, value),
  )
  const mutedText = { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' }
  let statsContent
  if (!activeBucket) {
    statsContent = h('div', { style: { ...mutedText, padding: '14px 0' } },
      statsError ? t(statsError) : t('statsNoVariants'))
  } else {
    const outcomes = activeBucket.outcomes || {}
    const variants = Array.isArray(liveStats.variants) ? liveStats.variants : []
    const tokenInfo = activeBucket.tokens || {}
    const cacheRead = tokenInfo.cacheRead || 0
    const cacheWrite = tokenInfo.cacheWrite || 0
    const totalInput = (tokenInfo.input || 0) + cacheRead + cacheWrite
    const tokenLine = t('statsTokensIn') + ' ' + totalInput
      + (cacheRead || cacheWrite ? ' (' + t('statsCacheRead') + ' ' + cacheRead + ' · ' + t('statsCacheWrite') + ' ' + cacheWrite + ')' : '')
      + ' · ' + t('statsTokensOut') + ' ' + (tokenInfo.output || 0)
    const q = activeBucket.quality
    const rates = ['effectiveRate', 'rewriteRate', 'meanRetention', 'onTimeRate']
    const qualityValues = row => {
      const counts = [row.resolved, row.accepted, row.accepted, row.timingSamples]
      return rates.map((key, i) => pct(row[key]) + ' (' + counts[i] + ')')
    }
    const tableRow = (key, tag, cells) => h('tr', { key }, ...cells.map((value, i) =>
      h(tag, { key: i, style: { textAlign: i ? 'right' : 'left', padding: '4px 8px', whiteSpace: 'nowrap' } }, value)))
    statsContent = h(React.Fragment, null,
      q && h(React.Fragment, null,
        h('div', { className: 'dsh-ca-stats-grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 8 } },
          ...qualityValues(q).map((value, i) => statCell(rates[i], t(rates[i]), value)),
          statCell('unknownQuality', t('unknownQuality'), String(q.unmeasured))),
        h('p', { style: mutedText }, t('qualityNote')),
        h('div', null, t('reasonTitle') + ' · ' + q.classified + ' / ' + q.predictions),
        h('p', { style: mutedText }, ['local', 'model', 'filtered', 'empty', 'truncated'].map((key, i) =>
          t('reasonNames').split('|')[i] + ' ' + q.reasons[key] + ' (' + pct(q.predictions ? q.reasons[key] / q.predictions : null) + ')').join(' · ')),
        (() => {
          if (!(q.reasons?.filtered > 0) || !q.filterRules) return null
          const items = Object.entries(q.filterRules).filter(([, n]) => n > 0)
          if (!items.length) return null
          return h('p', { className: 'dsh-ca-filter-rules', style: mutedText },
            t('filterRuleTitle') + '：' + items.map(([k, n]) => t('filterRule_' + k) + ' ' + n).join(' · '))
        })(),
        (activeBucket.redactions || 0) > 0 && h('p', { className: 'dsh-ca-redactions-note', style: mutedText },
          t('statsRedactions') + '：' + activeBucket.redactions),
        liveStats.models?.length > 0 && h('details', { style: { marginBottom: 12 } },
          h('summary', { style: { cursor: 'pointer' } }, t('modelTitle')),
          liveStats.models.some(m => /^#[a-f0-9]{8}$/.test(m.label)) && h('p', { style: mutedText }, t('modelAliasHint')),
          liveStats.modelsAtCapacity && h('p', { style: mutedText }, t('modelLimitHint')),
          h('div', { style: { overflowX: 'auto', fontSize: 12 } },
            h('table', null,
              h('thead', null, tableRow('head', 'th', ['modelTitle', 'callCount', ...rates, 'statsLatency'].map(k => t(k)))),
              h('tbody', null, ...liveStats.models.map(m => tableRow(m.key, 'td', [
                m.label, m.dispatched, ...qualityValues(m.quality), fmtMs(m.avgLatencyMs),
              ]))))))),
      h('details', { className: 'dsh-ca-usage' },
        h('summary', { style: { cursor: 'pointer', padding: '10px 0' } }, t('detailsTitle')),
        h('div', {
          className: 'dsh-ca-stats-grid',
          style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '14px 18px', padding: '14px 0 10px' },
        },
          statCell('predictions', t('statsPredictions'), String(activeBucket.predictions || 0)),
          statCell('abstain', t('statsAbstain'), pct(activeBucket.abstainRate)),
          statCell('samples', t('samples'), activeBucket.resolved ?? '—'),
          statCell('adoption', t('adoption'), pct(activeBucket.adoptionRate)),
          statCell('unchanged', t('statsUnchanged'), pct(activeBucket.unchangedRate)),
          statCell('edited', t('statsEdited'), pct(activeBucket.editedRate)),
          statCell('ignored', t('statsIgnored'), pct(activeBucket.ignoredRate)),
          statCell('latency', t('statsLatency'), fmtMs(activeBucket.avgLatencyMs)),
          statCell('saved', t('statsSaved'), (activeBucket.savedChars || 0) + t('statsSavedUnit')),
          statCell('displayRate', t('displayRate'), pct(activeBucket.displayRate)),
          statCell('perThousand', t('perThousand'), String(activeBucket.callsPer1000Shown ?? '—')),
          statCell('shown', t('shown'), String(activeBucket.shown || 0)),
          statCell('tabs', t('tabs'), String(activeBucket.tabs || 0)),
          statCell('unseen', t('unseen'), String(activeBucket.unseen || 0)),
          statCell('retained', t('retained'), activeBucket.shown ? (100 * activeBucket.displaySaved / activeBucket.shown).toFixed(1) : '—'),
          statCell('delay', t('displayDelay'), fmtMs(activeBucket.displayP50) + ' / ' + fmtMs(activeBucket.displayP95)),
          statCell('redactions', t('statsRedactions'), String(activeBucket.redactions || 0)),
        ),
        h('div', { style: mutedText },
          t('statsOutcomeSuccess') + ' ' + (outcomes.PREDICTED || 0) + ' · ' +
          t('statsOutcomeAbstain') + ' ' + (outcomes.ABSTAIN || 0) + ' · ' +
          t('statsOutcomeTimeout') + ' ' + (outcomes.TIMEOUT || 0) + ' · ' +
          t('statsOutcomeError') + ' ' + (outcomes.ERROR || 0) + ' · ' +
          t('statsResolved') + ' ' + (activeBucket.resolved || 0) + ' · ' +
          t('statsDropped') + ' ' + (activeBucket.dropped || 0)),
        h('div', { style: { ...mutedText, marginTop: '2px' } },
          tokenLine),
      ),
      h('details', {
        className: 'dsh-ca-stats-variants',
        style: { borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))', marginTop: '12px', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' },
      },
        h('summary', { style: { cursor: 'pointer', fontSize: '12px', lineHeight: '18px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)' } }, t('statsVariants')),
        variants.length
          ? variants.map((v) => h('div', {
            key: v.key, className: 'dsh-ca-stats-variant',
            style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
          }, formatVariant(v.key) + ' — ' +
            t('samples') + ' ' + v.resolved + ' · ' +
            t('effectiveRate') + ' ' + pct(v.quality?.effectiveRate) + ' · ' +
            t('onTimeRate') + ' ' + pct(v.quality?.onTimeRate) + ' · ' +
            t('adoption') + ' ' + pct(v.adoptionRate) + ' · ' +
            t('statsPredictions') + ' ' + v.predictions + ' · ' +
            t('statsAbstain') + ' ' + pct(v.abstainRate) + ' · ' +
            t('statsUnchanged') + ' ' + pct(v.unchangedRate) + ' · ' +
            t('statsEdited') + ' ' + pct(v.editedRate) + ' · ' +
            t('statsIgnored') + ' ' + pct(v.ignoredRate) + ' · ' +
            t('statsLatency') + ' ' + fmtMs(v.avgLatencyMs) + ' · ' +
            t('statsSaved') + ' ' + v.savedChars + t('statsSavedUnit')))
          : h('div', { style: mutedText }, t('statsNoVariants')),
      ),
      h('div', {
        style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))', marginTop: '12px', padding: '10px 0 12px' },
      },
        h('span', { style: { ...mutedText, fontSize: '11px', lineHeight: '16px', flex: '1 1 240px', minWidth: 0 } }, t('statsHint')),
        h('div', { className: 'dsh-ca-stats-actions', style: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '8px', flex: '0 0 auto', marginLeft: 'auto' } },
          h('button', {
            type: 'button', className: 'dsh-ca-stats-export',
            title: t('statsExportTitle'),
            onClick: onExport,
            style: { flex: 'none', padding: '4px 10px', border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.32))', borderRadius: '8px', background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)', font: 'inherit', fontSize: '12px', lineHeight: '18px', cursor: 'pointer' },
          }, ui.exported ? t('statsExported') : t('statsExport')),
          !liveStats?.storage?.readError && h('button', {
            type: 'button', className: 'dsh-ca-stats-reset',
            'data-armed': ui.resetArmed ? '1' : undefined,
            title: t('statsResetTitle'),
            onClick: onReset,
            style: { flex: 'none', padding: '4px 10px', border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.32))', borderRadius: '8px', background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)', font: 'inherit', fontSize: '12px', lineHeight: '18px', cursor: 'pointer' },
          }, ui.resetArmed ? t('statsResetConfirm') : t('statsReset')),
        ),
      ),
    )
  }
  const statsNotes = []
  if (statsError && activeBucket) statsNotes.push(t(statsError))
  const storageError = liveStats?.storage?.readError || liveStats?.storage?.lastSaveError
  if (storageError && storageError !== statsError) statsNotes.push(t(storageError === 'STATS_READ_FAILED' ? 'STATS_READ_FAILED' : 'STATS_WRITE_FAILED'))
  if (liveStats && liveStats.storage && liveStats.storage.loadedFromCorrupt) statsNotes.push(t('statsCorruptRecovered'))
  const scopeControl = h('div', {
    role: 'tablist', className: 'dsh-ca-stats-scope',
    style: { ...SETTINGS_STYLE.segments, padding: '2px', marginLeft: 'auto' },
  }, [
    ['today', t('statsScopeToday')],
    ['totals', t('statsScopeTotals')],
  ].map(([scopeKey, label]) => {
    const active = ui.scope === scopeKey
    return h('button', {
      key: scopeKey, type: 'button', role: 'tab', 'aria-selected': active,
      className: 'dsh-ca-seg-btn dsh-ca-scope-' + scopeKey,
      onClick: () => setStatsScope(scopeKey),
      style: { ...SETTINGS_STYLE.segment, height: '22px', lineHeight: '22px', padding: '0 8px', ...(active ? SETTINGS_STYLE.segmentActive : null) },
    }, label)
  }))
  return h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-stats-group', style: SETTINGS_STYLE.group },
    h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' } },
      h('h3', { className: 'dsh-ca-group-title', style: SETTINGS_STYLE.groupTitle }, ui.scope === 'totals' ? t('statsTitleTotals') : t('statsTitle')),
      scopeControl,
    ),
    h('div', { className: 'dsh-ca-card dsh-ca-stats-card', style: SETTINGS_STYLE.card }, statsContent),
    ...(statsNotes.length ? [h('p', { key: 'stats-notes', className: 'dsh-ca-note', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-state-error-primary, #c0392b)' } }, statsNotes.join(' · '))] : []),
  )
}
