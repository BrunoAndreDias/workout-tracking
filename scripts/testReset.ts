import { existsSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { DatabaseSync } from 'node:sqlite'

function emptyDatabase(path: string) {
  if (!existsSync(path)) return
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout = 5000; DELETE FROM stores; DELETE FROM snapshots;')
  } finally {
    db.close()
  }
}

export function resetHandler(path: string) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    if (req.method !== 'DELETE' || new URL(req.url ?? '/', 'http://localhost').pathname !== '/api/stores') return next()
    emptyDatabase(path)
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end('{}')
  }
}
