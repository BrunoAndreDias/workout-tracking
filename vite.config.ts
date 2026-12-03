import react from '@vitejs/plugin-react'
import type { Connect, Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import { feedbackDeps, withFeedback } from './server/feedback.ts'
import type { FeedbackDeps } from './server/feedback.ts'
import { dbPath, openStores, storeHandler } from './server/storeApi.ts'
import { themeKeyHtml } from './server/themeKeyHtml.ts'
import type { Stores } from './server/storeApi.ts'
import { USER_DEV_PORT } from './server/userDevPort.ts'

/** Mounts the store API in `vite` and `vite preview`. The database opens on the first request, so vitest never opens it. */
function storeApi(feedback: FeedbackDeps): Plugin {
  let stores: Stores | undefined
  const handle = withFeedback(storeHandler(() => (stores ??= openStores(dbPath()))), feedback)
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (req.url?.startsWith('/api/')) void handle(req, res).catch(next)
    else next()
  }
  return {
    name: 'workout-store-api',
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), themeKeyHtml(), storeApi(feedbackDeps(process.env))],
  server: { port: USER_DEV_PORT, strictPort: true },
  // Only the whisper worker imports it, and the dependency scan skips workers. Without this, vite finds it on the first mic tap and reloads the page mid-recording.
  optimizeDeps: { include: ['@huggingface/transformers'] },
  // Agent worktrees hold whole copies of the repo.
  test: { exclude: [...configDefaults.exclude, '.claude/**', '.sandcastle/worktrees/**'], restoreMocks: true },
})
