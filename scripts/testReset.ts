import { existsSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { dbPath } from '../server/storeApi.ts'

function emptyDatabase(path: string) {
  if (!existsSync(path)) return
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout = 5000; DELETE FROM stores; DELETE FROM snapshots;')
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

export function resetHandler(path: string) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    if (req.method !== 'DELETE' || new URL(req.url ?? '/', 'http://localhost').pathname !== '/api/stores') return next()
    emptyDatabase(path)
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end('{}')
  }
}
