import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failingReads } from './domain/memoryStorage.ts'
import { createStorageSession } from './domain/storageSession.ts'
import { STORES } from './domain/stores.ts'
import { startSync } from './sync.ts'
import { fakeServer } from './syncFixtures.ts'

const PLANS = 'workout-tracking:workout-plans'
const EXERCISES = 'workout-tracking:exercises'

const failOnRead = (target: string, nth: number) => {
  let reads = 0
  return (key: string) => key === target && ++reads === nth
}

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
    const storage = failingReads({ [PLANS]: '"local"' })
    storage.fail = failOnRead(PLANS, nth)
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
    const storage = failingReads()
    const sync = await startSync({ storage, health: createStorageSession(), fetch: server.fetch, debounceMs: 10 })
    storage.fail = failOnRead(EXERCISES, 1)
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(storage.data[EXERCISES]).toBe('"b"')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(sync.status()).toBe('connected')
  })
})
