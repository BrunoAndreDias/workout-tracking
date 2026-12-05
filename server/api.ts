import { feedbackEndpoint } from './feedback.ts'
import type { FeedbackDeps } from './feedback.ts'
import type { Endpoint } from './json.ts'
import { storeEndpoint } from './storeApi.ts'
import type { Stores } from './storeApi.ts'
import { isResetRequest, resetDbPath, resetEndpoint } from './testReset.ts'

type ApiDeps = { readonly stores: () => Stores; readonly feedback: FeedbackDeps }

export function apiHandler(env: NodeJS.ProcessEnv, deps: ApiDeps): Endpoint {
  const reset = env.WORKOUT_TEST === '1' ? resetEndpoint(resetDbPath(env)) : null
  const feedback = feedbackEndpoint(deps.feedback)
  const stores = storeEndpoint(deps.stores)
  return (req, res, url) => {
    if (reset && isResetRequest(req.method, url.pathname)) return reset(req, res, url)
    if (url.pathname === '/api/feedback') return feedback(req, res, url)
    return stores(req, res, url)
  }
}
