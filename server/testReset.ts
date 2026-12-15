import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { endpoint, send } from './json.ts'
import type { Endpoint } from './json.ts'
import { BUSY_TIMEOUT_PRAGMA, dbPath } from './storeApi.ts'
import type { DbSource } from './storeApi.ts'
import { STORES_PATH } from '../src/modules/store-server/serverRules.ts'

function emptyDatabase(path: string) {
  if (!existsSync(path)) return
  const db = new DatabaseSync(path)
  try {
    db.exec(`${BUSY_TIMEOUT_PRAGMA} DELETE FROM stores; DELETE FROM snapshots;`)
  } finally {
    db.close()
  }
}

export function resetDbPath(source: DbSource): string {
  if (!source.test) throw new Error('the test server reset needs WORKOUT_TEST=1 and a temp WORKOUT_DB: start it through scripts/testServer.mjs')
  return dbPath(source)
}

export function resetEndpoints(path: string): Readonly<Record<string, Endpoint>> {
  return {
    'GET /api/test-server': endpoint({ error: 'internal' }, (_req, res) => send(res, 200, { db: path })),
    [`DELETE ${STORES_PATH}`]: endpoint({ error: 'internal' }, (_req, res) => {
      emptyDatabase(path)
      send(res, 200, {})
    }),
  }
}
