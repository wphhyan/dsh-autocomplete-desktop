// Keep counts, limits and currency together even while the form has unsaved edits.
export function renderDailyUsage(h, t, stats, error, note) {
  const wrap = (...children) => h('div', {
    className: 'dsh-ca-daily', style: { paddingBottom: 14, overflowWrap: 'anywhere' },
  }, ...children)
  if (error || stats?.storage?.readError || stats?.dailyLimits === null) {
    return wrap(h('span', { style: note }, t('dailyUnavailable')))
  }
  if (!stats?.today || !stats.dailyLimits) return null
  const { dispatched, pricedCalls, partialPricedCalls, date } = stats.today
  const { calls, budget, spend } = stats.dailyLimits
  // Keep sub-cent charges legible without rounding them to zero.
  const money = value => stats.currency + value.toLocaleString('en-US', {
    useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 12,
  })
  const metric = (key, value, limit, reached) => h('div', {
    className: 'dsh-ca-' + key, style: { minWidth: 0 },
  },
    h('div', { style: note }, t(key)),
    h('div', { style: { fontVariantNumeric: 'tabular-nums', fontSize: 14, fontWeight: 600 } },
      value, ' / ', limit,
      reached && h('span', { style: { fontSize: 12, marginLeft: 6, color: 'var(--dsw-alias-state-error-primary,#bf5227)' } }, t('limitReached'))))
  return wrap(
    h('div', { style: { ...note, marginBottom: 6 } }, t('dailyActive'), ' · ', date),
    h('div', { style: {
      display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,145px),1fr))', gap: 12,
      padding: '10px 12px', borderRadius: 8, background: 'var(--dsw-alias-bg-layer-2,rgba(128,128,128,.08))',
    } },
    metric('dailyDispatched', dispatched, calls || t('noLimit'), calls > 0 && dispatched >= calls),
    metric('dailyEstimate', spend > 0 ? money(spend) : '—', budget ? money(budget) : t('noLimit'), budget > 0 && spend >= budget),
    metric('dailyCoverage', pricedCalls, dispatched, false)),
    pricedCalls < dispatched && h('div', { style: note },
      partialPricedCalls > 0 && t('partialCoverage') + ' ' + partialPricedCalls + ' · ', t('incompletePricing')),
    stats.persistent === false && h('div', { style: note }, t('dailyTemporary')),
  )
}
