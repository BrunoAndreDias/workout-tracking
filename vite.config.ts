import react from '@vitejs/plugin-react'
import type { Connect, Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import { apiHandler } from './server/api.ts'
import { setOnly } from './server/env.ts'
import { feedbackDeps } from './server/feedback.ts'
import { fontPreloadHtml } from './server/fontPreloadHtml.ts'
import { asHandler } from './server/json.ts'
import { CROSS_ORIGIN_ISOLATION } from './server/static.ts'
import { dbPath, MAX_BODY_BYTES, openStores } from './server/storeApi.ts'
import { themeKeyHtml } from './server/themeKeyHtml.ts'
import type { Stores } from './server/storeApi.ts'
import { USER_DEV_PORT } from './server/userDevPort.ts'

function storeApi(env: NodeJS.ProcessEnv): Plugin {
  let stores: Stores | undefined
  const handle = asHandler(apiHandler(env, { stores: () => (stores ??= openStores(dbPath(env), () => new Date())), maxBodyBytes: MAX_BODY_BYTES, feedback: feedbackDeps(env) }))
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (req.url?.startsWith('/api/')) handle(req, res)
    else next()
  }
  return {
    name: 'workout-store-api',
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  }
}

export default defineConfig({
  plugins: [react(), themeKeyHtml(), fontPreloadHtml(), storeApi(setOnly(process.env))],
  server: { port: USER_DEV_PORT, strictPort: true, headers: CROSS_ORIGIN_ISOLATION },
  preview: { headers: CROSS_ORIGIN_ISOLATION },
  optimizeDeps: { include: ['@huggingface/transformers'] },
  test: { exclude: [...configDefaults.exclude, '.claude/**', '.sandcastle/worktrees/**'], restoreMocks: true, setupFiles: ['scripts/testSetup.ts'] },
})
