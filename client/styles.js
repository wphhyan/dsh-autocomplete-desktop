export const CSS = `
@keyframes dsh-ca-pulse{0%,100%{opacity:1}50%{opacity:.42}}
.dsh-ca-toggle{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:4px;width:auto;min-width:28px;height:28px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;opacity:.82;transition:background-color .12s ease,color .12s ease,opacity .12s ease;white-space:nowrap}
.dsh-ca-toggle-label{font-size:12px;line-height:16px;white-space:nowrap;font-variant-numeric:tabular-nums}
.dsh-ca-toggle:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);opacity:1}
.dsh-ca-toggle:active{background:var(--dsw-alias-bg-layer-1)}
.dsh-ca-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-ca-toggle[data-on="1"]{color:var(--dsw-alias-brand-primary);opacity:1}
.dsh-ca-toggle[data-on="1"]:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}
.dsh-ca-toggle[data-busy="1"] svg{animation:dsh-ca-pulse 1.2s ease-in-out infinite}
.dsh-ca-privacy{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 7px;border:0;border-radius:8px;background:transparent;font-size:12px;white-space:nowrap;color:var(--dsw-alias-label-secondary,inherit);cursor:pointer}
.dsh-ca-privacy:hover{background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.12))}
.dsh-ca-privacy[aria-pressed="true"]{color:var(--dsw-alias-brand-primary,#4d6bfe);background:rgba(77,107,254,.12);font-weight:600}
.dsh-ca-privacy[data-warning="1"]{color:var(--dsw-alias-state-error-primary,#c0392b)}
.dsh-ca-privacy:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
.dsh-ca-privacy:disabled,.dsh-ca-switch:disabled{opacity:.65;cursor:default}
.dsh-ca-ghost{color:var(--dsw-alias-label-secondary);opacity:.66}
.dsh-ca-tab-hint{display:inline-block;margin-left:6px;padding:0 5px;border:0.5px solid currentColor;border-radius:4px;font-family:inherit;font-size:10px;line-height:15px;vertical-align:1px;opacity:.68}
.dsh-ca-switch:hover .dsh-ca-switch-track{filter:brightness(1.08)}
.dsh-ca-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:3px;border-radius:8px}
.dsh-ca-seg-btn:hover{filter:brightness(1.08)}
.dsh-ca-seg-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:2px}
.dsh-ca-stats-reset[data-armed="1"]{border-color:var(--dsw-alias-state-error-primary,#c0392b)!important;color:var(--dsw-alias-state-error-primary,#c0392b)!important;font-weight:600}
.dsh-ca-input:focus-visible,.dsh-ca-select:focus-visible,.dsh-ca-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
.dsh-ca-btn:hover{filter:brightness(1.08)}
.dsh-ca-switch-track{transition:background-color .15s ease}
.dsh-ca-switch-thumb{transition:transform .15s ease,background-color .15s ease}
.dsh-ca-seg-btn{transition:background-color .12s ease,color .12s ease}
@media (prefers-reduced-motion:reduce){.dsh-ca-toggle[data-busy="1"] svg{animation:none}.dsh-ca-toggle,.dsh-ca-switch-track,.dsh-ca-switch-thumb,.dsh-ca-seg-btn{transition:none}}
`

// Critical layout and switch visuals are inline so the switches stay
// visible even if a stylesheet rule or pseudo-element is not applied.
// Only theme tokens are used for colors, each with a plain fallback.
export const SETTINGS_STYLE = {
  page: { display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', minWidth: 0, padding: '8px 0', color: 'var(--dsw-alias-label-primary, inherit)' },
  title: { margin: 0, fontSize: '18px', lineHeight: '28px', fontWeight: 500 },
  group: { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 },
  groupTitle: { margin: 0, fontSize: '13px', lineHeight: '22px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)' },
  card: {
    minWidth: 0, padding: '0 16px',
    border: '0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2, rgba(128,128,128,.32)))',
    borderRadius: 'var(--dsw-radius-xl, 12px)',
    background: 'var(--dsw-alias-settings-card-fill, transparent)',
  },
  row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: '10px', columnGap: '24px', padding: '14px 0' },
  rowText: { display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0, flex: '1 1 220px' },
  rowControl: {
    flex: '0 0 auto', marginLeft: 'auto',
    display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
    flexWrap: 'wrap', gap: '8px', maxWidth: '100%',
  },
  rowTitle: { fontSize: '13px', lineHeight: '20px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)' },
  rowDesc: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
  note: { margin: 0, fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
  switch: {
    display: 'inline-flex', alignItems: 'center', gap: '8px', flex: 'none', margin: 0, padding: '4px 0 4px 2px',
    border: 0, background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)',
    font: 'inherit', fontSize: '12px', lineHeight: '16px', cursor: 'pointer',
  },
  track: { position: 'relative', display: 'inline-block', flex: 'none', width: '42px', height: '24px', borderRadius: '999px' },
  thumb: { position: 'absolute', top: '3px', left: '3px', width: '18px', height: '18px', borderRadius: '50%', boxShadow: '0 1px 2px rgba(0,0,0,.3)' },
  state: { minWidth: '3em', textAlign: 'left' },
  segments: {
    display: 'inline-flex', alignItems: 'center', gap: '4px', flex: 'none', padding: '3px', borderRadius: '10px',
    background: 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.14))',
    border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.32))',
  },
  segment: {
    minWidth: '34px', height: '26px', padding: '0 7px', border: 0, borderRadius: '7px',
    background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)',
    font: 'inherit', fontSize: '12px', lineHeight: '26px', textAlign: 'center', cursor: 'pointer',
  },
  segmentActive: {
    background: 'var(--dsw-alias-brand-primary, #111827)',
    color: 'var(--dsw-alias-bg-layer-1, #ffffff)',
    fontWeight: 600,
  },
}
