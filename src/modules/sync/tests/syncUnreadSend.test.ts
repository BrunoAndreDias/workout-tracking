import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failingStorage } from '../../storage/memoryStorage.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { fakeServer } from './syncFixtures.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises

let logged: unknown[][]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  logged = []
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(args))
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('a store read the browser refuses while sync sends', () => {
  it('names the store unread instead of failing, and still sends the other stores', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const storage = failingStorage()
    const warning = createStorageWarning()
    const sync = await startSync({ storage, warning, fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    sync.storage.setItem(PLANS, '"q"')
    storage.failRead(EXERCISES, 'next')
    await sync.flush()
    expect(sync.status()).toBe('connected')
    expect(warning.unreadStores()).toEqual([EXERCISES])
    expect(logged).toEqual([])
    expect(server.stores.get(PLANS)).toEqual({ doc: '"q"', rev: 2 })
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"a"', rev: 1 })
    expect(storage.data[EXERCISES]).toBe('"b"')
  })

  it('never sends that store again in the page, and sends it at the next start', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = failingStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    storage.failRead(EXERCISES, 'next')
    await sync.flush()
    sync.storage.setItem(EXERCISES, '"c"')
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"a"', rev: 1 })
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"c"', rev: 2 })
  })

  it('names the store unread when the read after a send is refused, keeping the change pending', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = failingStorage()
    const warning = createStorageWarning()
    const sync = await startSync({ storage, warning, fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    storage.failRead(EXERCISES, { nth: 2 })
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(sync.status()).toBe('connected')
    expect(warning.unreadStores()).toEqual([EXERCISES])
    expect(logged).toEqual([])
  })
})

describe('a store read the browser refuses while sync asks the server again', () => {
  it.each([
    ['listing the stores it holds', 1],
    ['reading the server’s answer', 2],
  ])('while %s names the store unread instead of failing', async (_when, nth) => {
    const server = fakeServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    const storage = failingStorage()
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    server.up = false
    const warning = createStorageWarning()
    const sync = await startSync({ storage, warning, fetch: server.fetch, ...SYNC_TIMINGS, retryMs: 1000 })
    server.up = true
    storage.failRead(PLANS, { nth })
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('connected')
    expect(warning.unreadStores()).toEqual([PLANS])
    expect(logged).toEqual([])
    expect(storage.data[PLANS]).toBe('"p"')
  })
})
