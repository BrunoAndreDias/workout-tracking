import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { asHandler } from './json.ts'
import { MAX_BODY_BYTES, openStores, storeEndpoint } from './storeApi.ts'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { httpStoreServer, STORE_TIMEOUTS } from '../src/modules/store-server/storeServer.ts'
import type { StoreServer } from '../src/modules/store-server/storeServer.ts'
import { memoryStoreServer } from '../src/modules/store-server/memoryStoreServer.ts'
import { listenOnFreePort } from './tests/listen.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises

let close = () => {}
afterEach(() => close())

async function realServer(): Promise<StoreServer> {
  const dir = mkdtempSync(join(tmpdir(), 'workout-agreement-'))
  const stores = openStores(join(dir, 'workout.sqlite'), () => new Date())
  const server = createServer(asHandler(storeEndpoint(() => stores, MAX_BODY_BYTES)))
  const url = await listenOnFreePort(server)
  close = () => {
    server.close()
    stores.close()
    rmSync(dir, { recursive: true, force: true })
  }
  return httpStoreServer({ fetch, origin: url.href, ...STORE_TIMEOUTS })
}

const script = async (server: StoreServer) => [
  await server.list({}),
  await server.save(PLANS, '{"a":1}', null),
  await server.save(PLANS, '{"a":1}', null),
  await server.save(PLANS, '{"a":2}', 1),
  await server.save(PLANS, '{"a":3}', 1),
  await server.save(EXERCISES, '{"e":1}', 4),
  await server.save(EXERCISES, 'not json', null),
  await server.save(EXERCISES, '{"e":1}', null),
  await server.list({ [PLANS]: 2, [EXERCISES]: 4 }),
  await server.list({}),
]

describe('the in-memory Store server', () => {
  it('answers a script of lists and saves as the real server does', async () => {
    const real = await script(await realServer())
    expect(await script(memoryStoreServer({}))).toEqual(real)
    expect(real.map((outcome) => outcome.kind)).toEqual(['ok', 'ok', 'ok', 'ok', 'conflict', 'conflict', 'refused', 'ok', 'ok', 'ok'])
    expect(real[8]).toEqual({ kind: 'ok', stores: { [PLANS]: { kind: 'unchanged', rev: 2 }, [EXERCISES]: { kind: 'doc', doc: '{"e":1}', rev: 1 } } })
  })
})
