import { describe, expect, it } from 'vitest'
import { exportBackup } from './modules/storage/session.ts'
import { createStorageSession } from './modules/storage/session.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS, STORE_ADDRESSES } from './modules/storage/addresses.ts'
import { STORE_NAMES, STORES } from './modules/storage/session.ts'
import { readServerCopy } from './sync.ts'
import { hang } from './requestFixtures.ts'
import { fakeServer } from './syncFixtures.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const SESSIONS = STORE_ADDRESS.workoutSessions

describe('readServerCopy', () => {
  it('holds every store the server has, and sends nothing back', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"plans"}', rev: 3 }, [SESSIONS]: { doc: '{"v":"sessions"}', rev: 1 } })
    const storage = await readServerCopy(server.fetch, 1000)
    expect(storage.getItem(PLANS)).toBe('{"v":"plans"}')
    expect(storage.getItem(SESSIONS)).toBe('{"v":"sessions"}')
    storage.setItem(PLANS, '{"v":"changed"}')
    expect(server.pulls).toEqual(['/api/stores'])
    expect(server.stores.get(PLANS)).toEqual({ doc: '{"v":"plans"}', rev: 3 })
  })

  it('fails every store read when the server does not answer, so no store loads as empty or exports as complete', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"plans"}', rev: 3 } })
    server.up = false
    for (const storage of [await readServerCopy(server.fetch, 1000), await readServerCopy(hang, 10)]) {
      for (const key of STORE_ADDRESSES) expect(() => storage.getItem(key)).toThrow()
      storage.setItem(DEVICE_ADDRESS.theme, 'dark')
      expect(storage.getItem(DEVICE_ADDRESS.theme)).toBe('dark')
    }
    const page = createStorageSession()
    const storage = await readServerCopy(hang, 10)
    page.loadAll(storage)
    expect([...page.unreadStores()].sort()).toEqual([...STORE_ADDRESSES].sort())
    expect(exportBackup(storage, STORES)).toMatchObject({ file: { stores: {} }, skipped: STORE_NAMES })
  })
})
