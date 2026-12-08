import { existsSync, mkdtempSync, rmSync, symlinkSync, unlinkSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { asHandler } from './json.ts'
import { dbPath, isRealDatabase, MAX_BODY_BYTES, openStores, storeEndpoint } from './storeApi.ts'
import type { Stores } from './storeApi.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { fakeHome } from './tests/fakeHome.ts'
import { listenOnFreePort } from './tests/listen.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises

let close = () => {}
const dirs: string[] = []
afterEach(() => {
  close()
  close = () => {}
  dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }))
})

function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'workout-store-'))
  dirs.push(dir)
  return dir
}

async function listen(stores: Stores, maxBodyBytes: number): Promise<string> {
  const server = createServer(asHandler(storeEndpoint(() => stores, maxBodyBytes)))
  const url = await listenOnFreePort(server)
  close = () => {
    server.close()
    stores.close()
  }
  return `${url.origin}/api/stores`
}

async function start(maxBodyBytes: number) {
  const file = join(tempDir(), 'workout.sqlite')
  const clock = { now: new Date(2026, 9, 6, 9, 0) }
  const base = await listen(openStores(file, () => clock.now), maxBodyBytes)
  const put = async (key: string, doc: string, baseRev: number | null) => {
    const res = await fetch(`${base}/${encodeURIComponent(key)}`, { method: 'PUT', body: JSON.stringify({ doc, baseRev }) })
    return { status: res.status, body: await res.json() }
  }
  const get = async () => (await fetch(base)).json()
  const snapshots = () => new DatabaseSync(file).prepare('SELECT day, key, doc FROM snapshots ORDER BY day').all()
  return { base, clock, file, put, get, snapshots }
}

describe('store API', () => {
  it('returns a written doc with rev 1, then rev 2 after a write on rev 1', async () => {
    const api = await start(MAX_BODY_BYTES)
    expect(await api.put(PLANS, '{"version":3}', null)).toEqual({ status: 200, body: { rev: 1 } })
    expect(await api.get()).toEqual({ [PLANS]: { doc: '{"version":3}', rev: 1 } })
    expect(await api.put(PLANS, '{"version":3,"x":1}', 1)).toEqual({ status: 200, body: { rev: 2 } })
    expect(await api.get()).toEqual({ [PLANS]: { doc: '{"version":3,"x":1}', rev: 2 } })
  })

  it('leaves out the doc of each store the client already has at its current rev', async () => {
    const api = await start(MAX_BODY_BYTES)
    await api.put(PLANS, '{"version":3}', null)
    await api.put(PLANS, '{"version":3,"x":1}', 1)
    const pull = async (have: string) => (await fetch(`${api.base}?have=${encodeURIComponent(have)}`)).json()
    expect(await pull(`${PLANS}:2`)).toEqual({ [PLANS]: { rev: 2 } })
    expect(await pull(`${PLANS}:1`)).toEqual({ [PLANS]: { doc: '{"version":3,"x":1}', rev: 2 } })
  })

  it('returns one store by key, and null at rev 0 for one never written', async () => {
    const api = await start(MAX_BODY_BYTES)
    await api.put(PLANS, '{"version":3}', null)
    const one = async (key: string) => (await fetch(`${api.base}/${encodeURIComponent(key)}`)).json()
    expect(await one(PLANS)).toEqual({ doc: '{"version":3}', rev: 1 })
    expect(await one(EXERCISES)).toEqual({ doc: null, rev: 0 })
  })

  it('sends a large answer compressed only to a request that accepts it, as the same JSON', async () => {
    const api = await start(MAX_BODY_BYTES)
    const doc = JSON.stringify({ version: 1, entries: Array.from({ length: 200 }, (_, i) => ({ date: `2026-01-${i}`, quality: 3 })) })
    await api.put(EXERCISES, doc, null)
    const raw = (acceptEncoding: string) =>
      new Promise<{ encoding: string | undefined; body: Buffer }>((resolve, reject) => {
        request(api.base, { headers: { 'accept-encoding': acceptEncoding } }, (res) => {
          const chunks: Buffer[] = []
          res.on('data', (c: Buffer) => chunks.push(c))
          res.on('end', () => resolve({ encoding: res.headers['content-encoding'], body: Buffer.concat(chunks) }))
        }).on('error', reject).end()
      })
    const gzip = await raw('gzip, deflate')
    expect(gzip.encoding).toBe('gzip')
    expect(JSON.parse(gunzipSync(gzip.body).toString())).toEqual({ [EXERCISES]: { doc, rev: 1 } })
    const br = await raw('gzip, deflate, br')
    expect(br.encoding).toBe('br')
    expect(JSON.parse(brotliDecompressSync(br.body).toString())).toEqual({ [EXERCISES]: { doc, rev: 1 } })
    const plain = await raw('identity')
    expect(plain.encoding).toBeUndefined()
    expect(JSON.parse(plain.body.toString())).toEqual({ [EXERCISES]: { doc, rev: 1 } })
  })

  it('answers a stale rev with 409 and the current doc, and changes nothing', async () => {
    const api = await start(MAX_BODY_BYTES)
    await api.put(EXERCISES, '{"a":1}', null)
    await api.put(EXERCISES, '{"a":2}', 1)
    expect(await api.put(EXERCISES, '{"a":3}', 1)).toEqual({ status: 409, body: { doc: '{"a":2}', rev: 2 } })
    expect(await api.put(EXERCISES, '{"a":3}', null)).toEqual({ status: 409, body: { doc: '{"a":2}', rev: 2 } })
    expect(await api.get()).toEqual({ [EXERCISES]: { doc: '{"a":2}', rev: 2 } })
  })

  it('accepts a retried write of the current doc at its current rev', async () => {
    const api = await start(MAX_BODY_BYTES)
    await api.put(EXERCISES, '{"a":1}', null)
    expect(await api.put(EXERCISES, '{"a":1}', null)).toEqual({ status: 200, body: { rev: 1 } })
  })

  it('answers 409 with no doc for a rev on a store never written', async () => {
    const api = await start(MAX_BODY_BYTES)
    expect(await api.put(EXERCISES, '{"a":1}', 4)).toEqual({ status: 409, body: { doc: null, rev: 0 } })
  })

  it('rejects an unknown key with 404 and a body that is not { doc: JSON text, baseRev } with 400', async () => {
    const api = await start(MAX_BODY_BYTES)
    expect((await api.put(DEVICE_ADDRESS.theme, '"dark"', null)).status).toBe(404)
    expect((await api.put(PLANS, '{not json', null)).status).toBe(400)
    const raw = await fetch(`${api.base}/${encodeURIComponent(PLANS)}`, { method: 'PUT', body: '{"doc":{"version":3},"baseRev":null}' })
    expect(raw.status).toBe(400)
    expect(await api.get()).toEqual({})
  })

  it('answers a body over the limit with 413 and keeps the store as it was', async () => {
    const api = await start(100)
    expect((await api.put(PLANS, '{"a":1}', null)).status).toBe(200)
    expect(await api.put(PLANS, JSON.stringify({ a: 'x'.repeat(200) }), 1)).toEqual({ status: 413, body: { error: 'body over 100 bytes' } })
    expect(await api.get()).toEqual({ [PLANS]: { doc: '{"a":1}', rev: 1 } })
  })

  it('answers a key with a bad % escape with 400', async () => {
    const api = await start(MAX_BODY_BYTES)
    const res = await fetch(`${api.base}/%E0`)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'bad store address' })
  })

  it('leaves out a row the database still holds under a key the app no longer keeps, before checking it', async () => {
    const api = await start(MAX_BODY_BYTES)
    await api.put(PLANS, '{"a":1}', null)
    const db = new DatabaseSync(api.file)
    db.prepare("INSERT INTO stores (key, doc, rev, updated_at) VALUES ('workout-tracking:health', '{}', 0, '')").run()
    db.close()
    expect(await api.get()).toEqual({ [PLANS]: { doc: '{"a":1}', rev: 1 } })
    expect((await fetch(`${api.base}/${encodeURIComponent('workout-tracking:health')}`)).status).toBe(404)
  })

  it('answers 500 to every query of a row that is not { doc: text, rev ≥ 1 }, and changes nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const api = await start(MAX_BODY_BYTES)
    await api.put(PLANS, '{"a":1}', null)
    const db = new DatabaseSync(api.file)
    db.prepare("UPDATE stores SET rev = 'x' WHERE key = ?").run(PLANS)
    expect((await fetch(api.base)).status).toBe(500)
    expect((await fetch(`${api.base}/${encodeURIComponent(PLANS)}`)).status).toBe(500)
    expect((await api.put(PLANS, '{"a":2}', 1)).status).toBe(500)
    expect(db.prepare('SELECT doc, rev FROM stores').all()).toEqual([{ doc: '{"a":1}', rev: 'x' }])
    db.close()
  })

  it('answers 500 to a row at rev 0, a negative rev or a fractional one', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const api = await start(MAX_BODY_BYTES)
    await api.put(PLANS, '{"a":1}', null)
    const db = new DatabaseSync(api.file)
    for (const rev of [0, -1, 1.5]) {
      db.prepare('UPDATE stores SET rev = ? WHERE key = ?').run(rev, PLANS)
      expect((await fetch(api.base)).status).toBe(500)
    }
    db.close()
  })

  it('keeps the doc as it was before the first write of each day, once', async () => {
    const api = await start(MAX_BODY_BYTES)
    await api.put(PLANS, '"mon-1"', null)
    await api.put(PLANS, '"mon-2"', 1)
    await api.put(PLANS, '"mon-3"', 2)
    api.clock.now = new Date(2026, 9, 7, 0, 30)
    await api.put(PLANS, '"tue-1"', 3)
    await api.put(PLANS, '"tue-2"', 4)
    expect(api.snapshots()).toEqual([
      { day: '2026-10-06', key: PLANS, doc: '"mon-1"' },
      { day: '2026-10-07', key: PLANS, doc: '"mon-3"' },
    ])
  })

  it('never empties the database over HTTP', async () => {
    const api = await start(MAX_BODY_BYTES)
    await api.put(PLANS, '{}', null)
    expect((await fetch(api.base, { method: 'DELETE' })).status).toBe(405)
    expect(await api.get()).toEqual({ [PLANS]: { doc: '{}', rev: 1 } })
  })
})

describe('a store that throws', () => {
  it('answers 500 with JSON and keeps answering the next request', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const stores: Stores = {
      all: () => {
        throw new Error('database is locked')
      },
      get: () => null,
      put: () => ({ ok: true, rev: 1 }),
      close: () => {},
    }
    const base = await listen(stores, MAX_BODY_BYTES)
    const failed = await fetch(base)
    expect(failed.status).toBe(500)
    expect(await failed.json()).toEqual({ error: 'internal' })
    expect(error).toHaveBeenCalled()
    const next = await fetch(`${base}/${encodeURIComponent(PLANS)}`)
    expect(next.status).toBe(200)
    expect(await next.json()).toEqual({ doc: null, rev: 0 })
  })
})

describe('a database that does not exist yet', () => {
  it('is not created by a read, only by the first write', async () => {
    const dir = join(tempDir(), 'fresh')
    const file = join(dir, 'workout.sqlite')
    const base = await listen(openStores(file, () => new Date()), MAX_BODY_BYTES)
    expect(await (await fetch(base)).json()).toEqual({})
    expect(existsSync(file)).toBe(false)
    expect(existsSync(dir)).toBe(false)
    const put = await fetch(`${base}/${encodeURIComponent(PLANS)}`, { method: 'PUT', body: JSON.stringify({ doc: '{"version":3}', baseRev: null }) })
    expect(await put.json()).toEqual({ rev: 1 })
    expect(existsSync(file)).toBe(true)
    expect(await (await fetch(base)).json()).toEqual({ [PLANS]: { doc: '{"version":3}', rev: 1 } })
  })
})

describe('dbPath', () => {
  it('uses WORKOUT_DB, refuses the default under WORKOUT_TEST, else lives in the home directory', () => {
    expect(dbPath({ WORKOUT_DB: '/tmp/x.sqlite', WORKOUT_TEST: '1' })).toBe('/tmp/x.sqlite')
    expect(() => dbPath({ WORKOUT_TEST: '1' })).toThrow('WORKOUT_TEST=1 needs its own WORKOUT_DB')
    expect(dbPath({}).endsWith('/.workout-tracking/workout.sqlite')).toBe(true)
  })
})

describe('isRealDatabase', () => {
  let remove = () => {}
  afterEach(() => remove())

  it('knows the real database by its path, through a symlink to it or to its folder, even before it exists', () => {
    const home = fakeHome()
    remove = home.remove
    expect(isRealDatabase(home.realDb)).toBe(true)
    expect(isRealDatabase(home.linkedDb)).toBe(true)
    expect(isRealDatabase(home.linkedDir)).toBe(true)
    expect(isRealDatabase(home.elsewhere)).toBe(false)
    unlinkSync(home.realDb)
    expect(isRealDatabase(home.realDb)).toBe(true)
    expect(isRealDatabase(home.linkedDir)).toBe(true)
  })

  it('knows a symlink to the real database before the file exists', () => {
    const home = fakeHome()
    remove = home.remove
    unlinkSync(home.realDb)
    expect(isRealDatabase(home.linkedDb)).toBe(true)
    const relative = join(home.realDb, '..', 'relative.sqlite')
    symlinkSync('workout.sqlite', relative)
    expect(isRealDatabase(relative)).toBe(true)
    const loop = join(home.realDb, '..', 'loop.sqlite')
    symlinkSync('loop.sqlite', loop)
    expect(isRealDatabase(loop)).toBe(false)
  })

  it('makes dbPath refuse a WORKOUT_DB that links to the real database under WORKOUT_TEST', () => {
    const home = fakeHome()
    remove = home.remove
    expect(() => dbPath({ WORKOUT_TEST: '1', WORKOUT_DB: home.linkedDb })).toThrow('real database')
    expect(() => dbPath({ WORKOUT_TEST: '1', WORKOUT_DB: home.linkedDir })).toThrow('real database')
    expect(dbPath({ WORKOUT_DB: home.linkedDb })).toBe(home.linkedDb)
  })
})
