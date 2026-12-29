/**
 * Host-side contract constants shared by config, stats and the host runtime.
 * The browser bundle (client.js) cannot import host modules; its embedded
 * copies are checked against these values by test/contracts.test.mjs so the
 * two halves cannot drift silently.
 */

export const REASONING_EFFORTS = ['auto', 'none', 'low', 'medium', 'high']

export const CONTEXT_TURNS_MIN = 1
export const CONTEXT_TURNS_MAX = 5
export const CONTEXT_TURNS_DEFAULT = 3

// Variant keys identify a stats bucket: turns=<int>;memory=on|off;prompt=<version> with an optional strategy suffix.
export const VARIANT_KEY_SOURCE = '^turns=(\\d+);memory=(on|off);prompt=([A-Za-z0-9._-]+)(?:;strategy=(fast|deep))?$'
export const VARIANT_KEY_RE = new RegExp(VARIANT_KEY_SOURCE)

export function formatVariantKey(turns, memory, promptVersion) {
  return 'turns=' + turns + ';memory=' + (memory ? 'on' : 'off') + ';prompt=' + promptVersion
}

// Every error code a prediction can surface to the client. The client maps
// each code to a localized message and falls back to PROVIDER_ERROR for
// anything outside this set.
export const PREDICTION_ERROR_CODES = [
  'DAILY_BUDGET', 'DAILY_CALL_LIMIT', 'PRICE_REQUIRED', 'TIMEOUT', 'NO_MODEL', 'NO_SESSION_MODEL',
  'CONFIG_READ_FAILED', 'STATS_READ_FAILED',
  'NO_RESULT', 'LLM_UNAVAILABLE', 'AUTH_FAILED', 'RATE_LIMITED', 'ACCOUNT_QUOTA', 'MODEL_UNAVAILABLE', 'PROVIDER_ERROR',
]
