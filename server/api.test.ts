import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiHandler } from './api.ts'
import { asHandler } from './json.ts'
import { dbPath, openStores } from './storeApi.ts'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans

let close = () => {}
afterEach(() => {
  close()
  close = () => {}
})

async function start(env: NodeJS.ProcessEnv, file: string) {
  const stores = openStores(file)
  const server = createServer(asHandler(apiHandler(env, { stores: () => stores, feedback: { enabled: false, run: async () => '' } })))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  close = () => {
    server.close()
    stores.close()
  }
  const address = server.address()
  if (typeof address !== 'object' || address === null) throw new Error('The test server has no TCP port')
  return `http://127.0.0.1:${address.port}/api/`
}

function tempFile() {
  const dir = mkdtempSync(join(tmpdir(), 'workout-api-'))
  const previous = close
  close = () => {
    previous()
    rmSync(dir, { recursive: true, force: true })
  }
  return join(dir, 'workout.sqlite')
}

describe('apiHandler', () => {
  it('routes feedback and the stores, and has no reset outside a test server', async () => {
    const file = tempFile()
    const base = await start({ WORKOUT_DB: file }, file)
    await fetch(`${base}stores/${encodeURIComponent(PLANS)}`, { method: 'PUT', body: JSON.stringify({ doc: '"mon"', baseRev: null }) })

    expect(await (await fetch(`${base}feedback`)).json()).toEqual({ enabled: false })
    expect((await fetch(`${base}stores`, { method: 'DELETE' })).status).toBe(405)
    expect((await fetch(`${base}test-server`)).status).toBe(404)
    expect(await (await fetch(`${base}stores`)).json()).toEqual({ [PLANS]: { doc: '"mon"', rev: 1 } })
  })

  it('empties the database on DELETE /api/stores under WORKOUT_TEST=1', async () => {
    const file = tempFile()
    const base = await start({ WORKOUT_TEST: '1', WORKOUT_DB: file }, file)
    await fetch(`${base}stores/${encodeURIComponent(PLANS)}`, { method: 'PUT', body: JSON.stringify({ doc: '"mon"', baseRev: null }) })

    expect(await (await fetch(`${base}test-server`)).json()).toEqual({ db: file })
    expect((await fetch(`${base}stores`, { method: 'DELETE' })).status).toBe(200)
    expect(await (await fetch(`${base}stores`)).json()).toEqual({})
  })

  it('answers a reset that fails with a JSON 500 instead of dying', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const file = tempFile()
    const stores = join(file, '..', 'not-a-database')
    mkdirSync(stores)
    const base = await start({ WORKOUT_TEST: '1', WORKOUT_DB: stores }, file)

    const reply = await fetch(`${base}stores`, { method: 'DELETE' })

    expect(reply.status).toBe(500)
    expect(await reply.json()).toEqual({ error: 'internal' })
    expect((await fetch(`${base}stores`)).status).toBe(200)
  })

  it('refuses to build a test server on the real database', () => {
    expect(() => apiHandler({ WORKOUT_TEST: '1', WORKOUT_DB: dbPath({}) }, { stores: () => openStores(tempFile()), feedback: { enabled: false, run: async () => '' } })).toThrow('real database')
  })
})
