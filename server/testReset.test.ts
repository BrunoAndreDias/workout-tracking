import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer, IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import { dbPath, openStores, storeHandler } from './storeApi.ts'
import { resetDbPath, resetHandler, withTestReset } from './testReset.ts'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans

let close = () => {}
afterEach(() => {
  close()
  close = () => {}
})

async function start() {
  const dir = mkdtempSync(join(tmpdir(), 'test-reset-'))
  const file = join(dir, 'workout.sqlite')
  const clock = { now: new Date(2026, 9, 6, 9, 0) }
  const stores = openStores(file, () => clock.now)
  const reset = resetHandler(file)
  const api = storeHandler(() => stores)
  const server = createServer((req, res) => reset(req, res, () => void api(req, res)))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  close = () => {
    server.close()
    stores.close()
    rmSync(dir, { recursive: true, force: true })
  }
  const address = server.address()
  if (typeof address !== 'object' || address === null) throw new Error('The test server has no TCP port')
  const base = `http://127.0.0.1:${address.port}/api/stores`
  const put = (doc: string, baseRev: number | null) => fetch(`${base}/${encodeURIComponent(PLANS)}`, { method: 'PUT', body: JSON.stringify({ doc, baseRev }) })
  const query = (sql: string) => {
    const db = new DatabaseSync(file)
    try {
      return db.prepare(sql).all()
    } finally {
      db.close()
    }
  }
  const snapshots = () => query('SELECT day, key, doc FROM snapshots')
  const rowsPerTable = () => query("SELECT name FROM sqlite_master WHERE type = 'table'").map(({ name }) => [name, query(`SELECT count(*) AS n FROM "${String(name)}"`)[0]?.n])
  return { base, clock, file, put, snapshots, rowsPerTable }
}

describe('the test server reset', () => {
  it('empties the stores and their snapshots on DELETE /api/stores', async () => {
    const api = await start()
    await api.put('"mon"', null)
    api.clock.now = new Date(2026, 9, 7, 9, 0)
    await api.put('"tue"', 1)
    expect(api.snapshots()).toHaveLength(1)

    const res = await fetch(api.base, { method: 'DELETE' })
    expect(res.status).toBe(200)
    expect(await (await fetch(api.base)).json()).toEqual({})
    expect(api.snapshots()).toEqual([])
    expect(api.rowsPerTable().filter(([, n]) => n !== 0)).toEqual([])
    expect((await api.put('"again"', null)).status).toBe(200)
  })

  it('creates no database when there is nothing to empty', async () => {
    const api = await start()
    expect((await fetch(api.base, { method: 'DELETE' })).status).toBe(200)
    expect(existsSync(api.file)).toBe(false)
  })

  it('names its database on GET /api/test-server, so a starter knows the server is its own', async () => {
    const api = await start()
    const res = await fetch(api.base.replace('/api/stores', '/api/test-server'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ db: api.file })
  })

  it('leaves every other request to the store API', async () => {
    const api = await start()
    await api.put('"mon"', null)
    expect((await fetch(`${api.base}/${encodeURIComponent(PLANS)}`, { method: 'DELETE' })).status).toBe(405)
    expect(await (await fetch(api.base)).json()).toEqual({ [PLANS]: { doc: '"mon"', rev: 1 } })
  })
})

describe('the database the reset empties', () => {
  it('is the WORKOUT_DB of a test server, never the real database', () => {
    expect(resetDbPath({ WORKOUT_TEST: '1', WORKOUT_DB: '/tmp/run/workout.sqlite' })).toBe('/tmp/run/workout.sqlite')
    expect(() => resetDbPath({ WORKOUT_DB: '/tmp/run/workout.sqlite' })).toThrow('WORKOUT_TEST=1')
    expect(() => resetDbPath({ WORKOUT_TEST: '1' })).toThrow('WORKOUT_TEST=1 needs its own WORKOUT_DB')
    expect(() => resetDbPath({ WORKOUT_TEST: '1', WORKOUT_DB: dbPath({}) })).toThrow('real database')
    expect(() => resetDbPath({ WORKOUT_TEST: '1', WORKOUT_DB: join(homedir(), '.workout-tracking', '..', '.workout-tracking', 'workout.sqlite') })).toThrow('real database')
  })
})

describe('withTestReset', () => {
  const api = () => {}

  it('adds no reset outside a test server, so npm run serve answers it 405', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'test-reset-'))
    const file = join(dir, 'workout.sqlite')
    const stores = openStores(file)
    const server = createServer(withTestReset(storeHandler(() => stores), { WORKOUT_DB: file }))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    close = () => {
      server.close()
      stores.close()
      rmSync(dir, { recursive: true, force: true })
    }
    const address = server.address()
    if (typeof address !== 'object' || address === null) throw new Error('The test server has no TCP port')
    const base = `http://127.0.0.1:${address.port}/api/stores`
    await fetch(`${base}/${encodeURIComponent(PLANS)}`, { method: 'PUT', body: JSON.stringify({ doc: '"mon"', baseRev: null }) })
    expect((await fetch(base, { method: 'DELETE' })).status).toBe(405)
    expect(await (await fetch(base)).json()).toEqual({ [PLANS]: { doc: '"mon"', rev: 1 } })
  })

  it('hands the store API its request and its outcome under WORKOUT_TEST=1', async () => {
    const failing = () => Promise.reject(new Error('store failed'))
    const wrapped = withTestReset(failing, { WORKOUT_TEST: '1', WORKOUT_DB: '/tmp/run/workout.sqlite' })
    const req = new IncomingMessage(new Socket())
    req.method = 'GET'
    req.url = '/api/stores'
    await expect(wrapped(req, new ServerResponse(req))).rejects.toThrow('store failed')
  })

  it('refuses to start a test server on the real database', () => {
    expect(() => withTestReset(api, { WORKOUT_TEST: '1', WORKOUT_DB: dbPath({}) })).toThrow('real database')
  })
})
