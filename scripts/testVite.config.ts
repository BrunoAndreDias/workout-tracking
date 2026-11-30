import { mergeConfig } from 'vite'
import type { Plugin } from 'vite'
import base from '../vite.config.ts'
import { resetHandler } from './testReset.ts'

const db = process.env.WORKOUT_DB
if (process.env.WORKOUT_TEST !== '1' || !db) throw new Error('scripts/testVite.config.ts is for scripts/testServer.mjs, which sets WORKOUT_TEST=1 and a temp WORKOUT_DB')

const testReset: Plugin = {
  name: 'workout-test-reset',
  enforce: 'pre',
  configureServer: (server) => void server.middlewares.use(resetHandler(db)),
}

export default mergeConfig(base, { plugins: [testReset] })
