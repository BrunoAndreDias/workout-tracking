import { existsSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { send } from './json.ts'
import type { Handler } from './json.ts'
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

export function withTestReset(api: Handler, env: NodeJS.ProcessEnv): Handler {
  if (env.WORKOUT_TEST !== '1') return api
  const reset = resetHandler(resetDbPath(env))
  return (req, res) => {
    let handled: Promise<void> | void = undefined
    reset(req, res, () => {
      handled = api(req, res)
    })
    return handled
  }
}

export function resetHandler(path: string) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname
    if (req.method === 'GET' && pathname === '/api/test-server') return send(res, 200, { db: path })
    if (req.method !== 'DELETE' || pathname !== '/api/stores') return next()
    emptyDatabase(path)
    send(res, 200, {})
  }
}
