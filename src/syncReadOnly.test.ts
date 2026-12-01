import { describe, expect, it, vi } from 'vitest'
import { DEVICE_KEY, STORE_KEYS } from './domain/storeKeys.ts'
import { STORE_NAMES, STORES } from './domain/stores.ts'
import { readServerCopy } from './sync.ts'
import { fakeServer, hang } from './syncFixtures.ts'

const PLANS = 'workout-tracking:workout-plans'
const SESSIONS = 'workout-tracking:workout-sessions'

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
      for (const key of STORE_KEYS) expect(() => storage.getItem(key)).toThrow()
      storage.setItem(DEVICE_KEY.theme, 'dark')
      expect(storage.getItem(DEVICE_KEY.theme)).toBe('dark')
    }
    vi.resetModules()
    const [{ loadAll }, { unreadStores }, { exportBackup }] = await Promise.all([import('./domain/stores.ts'), import('./domain/storageHealth.ts'), import('./domain/backup.ts')])
    const storage = await readServerCopy(hang, 10)
    loadAll(storage)
    expect([...unreadStores()].sort()).toEqual([...STORE_KEYS].sort())
    expect(exportBackup(storage, STORES)).toMatchObject({ file: { stores: {} }, skipped: STORE_NAMES })
  })
})
