import { sendJson } from './http.js'

export function registerCatalogRoutes(route, { modelResolver, configStore }) {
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
