import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failingStorage } from './modules/storage/memoryStorage.ts'
import { createStorageSession } from './modules/storage/session.ts'
import { STORES } from './modules/storage/session.ts'
import { startSync } from './sync.ts'
import { fakeServer } from './syncFixtures.ts'

const PLANS = STORES.workoutPlans.key
const EXERCISES = STORES.exercises.key

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('a store read that throws as sync starts', () => {
  it.each([
    ['looking for changes to send', 1],
    ['taking the server’s copies', 2],
  ])('while %s names the store unread, keeps its text and never sends it in that page', async (_when, nth) => {
    const server = fakeServer({ [PLANS]: { doc: '"server"', rev: 2 }, [EXERCISES]: { doc: '"e"', rev: 1 } })
    const storage = failingStorage({ [PLANS]: '"local"' })
    storage.failRead(PLANS, { nth })
    const page = createStorageSession()
    const sync = await startSync({ storage, health: page, fetch: server.fetch, debounceMs: 10 })
    expect(page.unreadStores()).toEqual([PLANS])
    expect(sync.status()).toBe('connected')
    expect(storage.data[PLANS]).toBe('"local"')
    expect(storage.data[EXERCISES]).toBe('"e"')
    expect(page.saveStore(STORES.workoutPlans, { plans: [], activePlanId: null }, sync.storage)).toBe(false)
    await sync.flush()
    expect(storage.data[PLANS]).toBe('"local"')
    expect(server.stores.get(PLANS)).toEqual({ doc: '"server"', rev: 2 })
  })
})

describe('a change whose earlier text cannot be read', () => {
  it('is still kept and sent', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = failingStorage()
    const sync = await startSync({ storage, health: createStorageSession(), fetch: server.fetch, debounceMs: 10 })
    storage.failRead(EXERCISES, 'next')
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(storage.data[EXERCISES]).toBe('"b"')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(sync.status()).toBe('connected')
  })
})
