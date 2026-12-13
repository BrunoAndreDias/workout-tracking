import { existsSync, lstatSync, mkdirSync, readlinkSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { envOf } from './env.ts'
import { decodePath, endpoint, readBody, send } from './json.ts'
import type { Endpoint } from './json.ts'
import { toIsoDate } from '../src/domain/dates.ts'
import { isStoreAddress, STORE_ADDRESSES } from '../src/modules/storage/addresses.ts'
import type { StoreAddress } from '../src/modules/storage/addresses.ts'
import { isRecord } from '../src/domain/records.ts'
import { answerList, currentReply, decidePut, isRev, parseHave, parsePut, STORES_PATH } from '../src/modules/store-server/serverRules.ts'
import type { PutReply, Stored, StoreList } from '../src/modules/store-server/serverRules.ts'

export const BUSY_TIMEOUT_PRAGMA = 'PRAGMA busy_timeout = 5000;'

type PutResult = { readonly ok: true; readonly rev: number } | { readonly ok: false; readonly current: Stored | null }

export interface Stores {
  all(): StoreList
  get(address: StoreAddress): Stored | null
  put(address: StoreAddress, doc: string, baseRev: number | null): PutResult
  close(): void
}

function toStored(row: unknown): Stored {
  if (isRecord(row) && typeof row.doc === 'string' && isRev(row.rev)) return { doc: row.doc, rev: row.rev }
  throw new Error('a stores row is not { doc: text, rev: integer >= 1 }')
}

const toStoredOrNull = (row: unknown): Stored | null => (row === undefined ? null : toStored(row))

const realDatabase = () => join(homedir(), '.workout-tracking', 'workout.sqlite')

const MAX_LINK_HOPS = 40

function canonical(path: string, hops: number): string {
  const absolute = resolve(path)
  if (existsSync(absolute)) return realpathSync(absolute)
  const parent = dirname(absolute)
  if (parent === absolute) return absolute
  const realParent = canonical(parent, hops)
  const dangling = hops < MAX_LINK_HOPS && lstatSync(absolute, { throwIfNoEntry: false })?.isSymbolicLink()
  return dangling ? canonical(resolve(realParent, readlinkSync(absolute)), hops + 1) : join(realParent, basename(absolute))
}

export const sameFile = (a: string, b: string): boolean => canonical(a, 0) === canonical(b, 0)

export const isRealDatabase = (path: string): boolean => sameFile(path, realDatabase())

export function dbPath(env: NodeJS.ProcessEnv): string {
  const read = envOf(env)
  const test = read.text('WORKOUT_TEST') === '1'
  const db = read.text('WORKOUT_DB')
  if (db === undefined) {
    if (test) throw new Error('WORKOUT_TEST=1 needs its own WORKOUT_DB: tests never open the real database')
    return realDatabase()
  }
  if (test && isRealDatabase(db)) throw new Error(`WORKOUT_TEST=1 refuses WORKOUT_DB ${db}: it is the real database`)
  return db
}

export function openStores(path: string, now: () => Date): Stores {
  const open = () => {
    mkdirSync(dirname(path), { recursive: true })
    const db = new DatabaseSync(path)
    db.exec(`
      PRAGMA journal_mode = WAL;
      ${BUSY_TIMEOUT_PRAGMA}
      CREATE TABLE IF NOT EXISTS stores (key TEXT PRIMARY KEY, doc TEXT NOT NULL, rev INTEGER NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS snapshots (day TEXT NOT NULL, key TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (day, key));
    `)
    return {
      db,
      selectAll: db.prepare('SELECT key, doc, rev FROM stores'),
      selectOne: db.prepare('SELECT doc, rev FROM stores WHERE key = ?'),
      snapshot: db.prepare('INSERT OR IGNORE INTO snapshots (day, key, doc) VALUES (?, ?, ?)'),
      upsert: db.prepare(
        'INSERT INTO stores (key, doc, rev, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET doc = excluded.doc, rev = excluded.rev, updated_at = excluded.updated_at',
      ),
    }
  }
  let opened: ReturnType<typeof open> | undefined
  const existing = () => opened ?? (existsSync(path) ? (opened = open()) : undefined)

  return {
    all() {
      const out: StoreList = {}
      for (const row of existing()?.selectAll.all() ?? []) {
        if (typeof row.key === 'string' && isStoreAddress(row.key)) out[row.key] = toStored(row)
      }
      return out
    },
    get(address) {
      return toStoredOrNull(existing()?.selectOne.get(address))
    },
    put(address, doc, baseRev) {
      const { db, selectOne, snapshot, upsert } = (opened ??= open())
      db.exec('BEGIN IMMEDIATE')
      try {
        const current = toStoredOrNull(selectOne.get(address))
        const decision = decidePut(current, doc, baseRev)
        if (decision.outcome !== 'write') {
          db.exec('COMMIT')
          return decision.outcome === 'same-doc' ? { ok: true, rev: decision.rev } : { ok: false, current }
        }
        const at = now()
        if (current) snapshot.run(toIsoDate(at), address, current.doc)
        upsert.run(address, doc, decision.rev, at.toISOString())
        db.exec('COMMIT')
        return { ok: true, rev: decision.rev }
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
    close() {
      opened?.db.close()
    },
  }
}

export const MAX_BODY_BYTES = 64 * 1024 * 1024

export function storeEndpoint(stores: () => Stores, maxBodyBytes: number): Endpoint {
  return endpoint({ error: 'internal' }, async (req, res, url) => {
    const path = url.pathname
    if (path === STORES_PATH) {
      if (req.method === 'GET') return send(res, 200, answerList(stores().all(), parseHave(url.searchParams.get('have'))))
      return send(res, 405, { error: 'method not allowed' })
    }
    const named = path.startsWith(`${STORES_PATH}/`) ? path.slice(STORES_PATH.length + 1) : ''
    if (named === '' || named.includes('/')) return send(res, 404, { error: 'not found' })
    const address = decodePath(named)
    if (address === null) return send(res, 400, { error: 'bad store address' })
    if (!isStoreAddress(address)) return send(res, 404, { error: `unknown store ${address}`, stores: STORE_ADDRESSES })
    if (req.method === 'GET') return send(res, 200, currentReply(stores().get(address)))
    if (req.method !== 'PUT') return send(res, 405, { error: 'method not allowed' })
    const text = await readBody(req, maxBodyBytes)
    if (text === null) return send(res, 413, { error: `body over ${maxBodyBytes} bytes` })
    const body = parsePut(text)
    if (!body) return send(res, 400, { error: 'expected { doc: <JSON text>, baseRev: <rev> | null }' })
    const result = stores().put(address, body.doc, body.baseRev)
    if (result.ok) return send(res, 200, { rev: result.rev } satisfies PutReply)
    return send(res, 409, currentReply(result.current))
  })
}
