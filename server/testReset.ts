import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { endpoint, send } from './json.ts'
import type { Endpoint } from './json.ts'
import { BUSY_TIMEOUT_PRAGMA, dbPath } from './storeApi.ts'

function emptyDatabase(path: string) {
  if (!existsSync(path)) return
  const db = new DatabaseSync(path)
  try {
    db.exec(`${BUSY_TIMEOUT_PRAGMA} DELETE FROM stores; DELETE FROM snapshots;`)
  } finally {
    db.close()
  }
}

export function resetDbPath(env: NodeJS.ProcessEnv): string {
  if (env.WORKOUT_TEST !== '1') throw new Error('the test server reset needs WORKOUT_TEST=1 and a temp WORKOUT_DB: start it through scripts/testServer.mjs')
  const path = dbPath(env)
  if (resolve(path) === resolve(dbPath({}))) throw new Error(`the test server reset refuses ${path}: it is the real database`)
  return path
}

export const isResetRequest = (method: string | undefined, path: string): boolean =>
  (method === 'GET' && path === '/api/test-server') || (method === 'DELETE' && path === '/api/stores')

export function resetEndpoint(path: string): Endpoint {
  return endpoint({ error: 'internal' }, (_req, res, url) => {
    if (url.pathname === '/api/test-server') return send(res, 200, { db: path })
    emptyDatabase(path)
    send(res, 200, {})
  })
}
