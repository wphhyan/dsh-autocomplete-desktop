import { sendJson } from './http.js'
import { matchReferencePriceCandidates, modelQueryTokens } from './pricing.js'

export function registerCatalogRoutes(route, { modelResolver, priceReference, fxRate, configStore }) {
  route('GET', '/composer-autocomplete/prices', async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost')
    const result = await priceReference.getPrices({ refresh: url.searchParams.get('refresh') === '1' })
    sendJson(res, result.ok ? 200 : 502, result)
  })

  route('GET', '/composer-autocomplete/prices/match', async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost')
    const query = String(url.searchParams.get('q') || '').trim()
    if (!query) return sendJson(res, 400, { ok: false, error: 'QUERY_REQUIRED', candidates: [] })
    if (Array.from(query).length > 200) return sendJson(res, 400, { ok: false, error: 'QUERY_TOO_LONG', candidates: [] })
    const provider = String(url.searchParams.get('provider') || '').trim().slice(0, 120)
    const rawLimit = Number(url.searchParams.get('limit'))
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(10, Math.floor(rawLimit)) : 5
    const prices = await priceReference.getPrices({ refresh: url.searchParams.get('refresh') === '1' })
    const models = Array.isArray(prices.models) ? prices.models : []
    const meta = {
      source: prices.source, sourceUrl: prices.sourceUrl, currency: prices.currency, unit: prices.unit,
      fetchedAt: prices.fetchedAt, stale: Boolean(prices.stale),
    }
    if (!prices.ok && !models.length) {
      return sendJson(res, 502, {
        ok: false, error: prices.error || 'PRICE_FETCH_FAILED', candidates: [],
        query, provider: provider || 'auto', ...meta,
      })
    }
    const candidates = matchReferencePriceCandidates(models, provider, query, { limit })
    sendJson(res, 200, {
      ok: true, ...meta, ...(prices.error ? { error: prices.error } : {}),
      query, provider: provider || 'auto', keywords: modelQueryTokens(query, provider), candidates,
    })
  })

  route('GET', '/composer-autocomplete/fx', async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost')
    const result = await fxRate.getRate({ refresh: url.searchParams.get('refresh') === '1' })
    sendJson(res, result.ok ? 200 : 502, result)
  })

  route('GET', '/composer-autocomplete/models', async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost')
    const refresh = url.searchParams.get('refresh') === '1'
    const models = await modelResolver.listAvailableModels(refresh)
    sendJson(res, 200, {
      ok: true,
      provider: configStore.current.provider,
      model: configStore.current.model,
      models,
    })
  })
}
