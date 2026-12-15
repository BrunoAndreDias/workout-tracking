import { feedbackEndpoint } from './feedback.ts'
import type { FeedbackDeps } from './feedback.ts'
import type { Endpoint } from './json.ts'
import { storeEndpoint } from './storeApi.ts'
import type { Stores } from './storeApi.ts'
import { resetDbPath, resetEndpoints } from './testReset.ts'

type ApiDeps = { readonly stores: () => Stores; readonly maxBodyBytes: number; readonly feedback: FeedbackDeps }

type ApiConfig = { readonly test: boolean; readonly db: string }

export function apiHandler(config: ApiConfig, deps: ApiDeps): Endpoint {
  const reset = config.test ? resetEndpoints(resetDbPath(config)) : {}
  const feedback = feedbackEndpoint(deps.feedback)
  const stores = storeEndpoint(deps.stores, deps.maxBodyBytes)
  return (req, res, url) => {
    const resetRoute = reset[`${req.method} ${url.pathname}`]
    if (resetRoute) return resetRoute(req, res, url)
    if (url.pathname === '/api/feedback') return feedback(req, res, url)
    return stores(req, res, url)
  }
}
