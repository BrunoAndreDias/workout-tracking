import { mergeConfig } from 'vite'
import type { Plugin } from 'vite'
import base from '../vite.config.ts'
import { resetDbPath, resetHandler } from '../server/testReset.ts'

const db = resetDbPath(process.env)

const testReset: Plugin = {
  name: 'workout-test-reset',
  enforce: 'pre',
  configureServer: (server) => void server.middlewares.use(resetHandler(db)),
}

export default mergeConfig(base, { plugins: [testReset], cacheDir: process.env.E2E_VITE_CACHE_DIR })
