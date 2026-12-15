import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failingStorage, saveStore } from '../../storage/testing.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { createStorageSession } from '../../storage/session.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { memoryStoreServer } from '../../store-server/testing.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises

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
    const server = memoryStoreServer({ [PLANS]: { doc: '"server"', rev: 2 }, [EXERCISES]: { doc: '"e"', rev: 1 } })
    const storage = failingStorage({ [PLANS]: '"local"' })
    storage.failRead(PLANS, { nth })
    const warning = createStorageWarning()
    const sync = await startSync({ storage, warning, server, ...SYNC_TIMINGS, debounceMs: 10 })
    const page = createStorageSession(sync.storage, warning)
    expect(page.unreadStores()).toEqual([PLANS])
    expect(sync.status()).toBe('connected')
    expect(storage.data[PLANS]).toBe('"local"')
    expect(storage.data[EXERCISES]).toBe('"e"')
    expect(saveStore(page, 'workoutPlans', { plans: [], activePlanId: null })).toBe(false)
    await sync.flush()
    expect(storage.data[PLANS]).toBe('"local"')
    expect(server.stores.get(PLANS)).toEqual({ doc: '"server"', rev: 2 })
  })
})

describe('a change whose earlier text cannot be read', () => {
  it('is kept, names the store unread, and is sent at the next start', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = failingStorage({})
    const warning = createStorageWarning()
    const sync = await startSync({ storage, warning, server, ...SYNC_TIMINGS, debounceMs: 10 })
    storage.failRead(EXERCISES, 'next')
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(storage.data[EXERCISES]).toBe('"b"')
    expect(warning.unreadStores()).toEqual([EXERCISES])
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"a"', rev: 1 })
    expect(sync.status()).toBe('connected')
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
  })
})

describe('a store read that throws something other than the browser refusing', () => {
  const bugOn = (storage: Pick<Storage, 'getItem'>, address: string) => {
    const read = storage.getItem.bind(storage)
    const bug = new TypeError('bug')
    storage.getItem = (key: string) => {
      if (key === address) throw bug
      return read(key)
    }
    return bug
  }

  it('reaches the caller of the start instead of naming the store unread', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '"server"', rev: 2 } })
    const storage = memoryStorage({ [PLANS]: '"local"' })
    const bug = bugOn(storage, PLANS)
    const warning = createStorageWarning()
    await expect(startSync({ storage, warning, server, ...SYNC_TIMINGS })).rejects.toBe(bug)
    expect(warning.unreadStores()).toEqual([])
  })

  it('reaches the caller of a change instead of naming the store unread', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({})
    const warning = createStorageWarning()
    const sync = await startSync({ storage, warning, server, ...SYNC_TIMINGS, debounceMs: 10 })
    const bug = bugOn(storage, EXERCISES)
    expect(() => sync.storage.setItem(EXERCISES, '"b"')).toThrow(bug)
    expect(warning.unreadStores()).toEqual([])
  })
})
