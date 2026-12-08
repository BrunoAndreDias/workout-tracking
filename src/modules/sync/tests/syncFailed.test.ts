import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { fakeServer, throwOnNextList, throwOnNextPut } from './syncFixtures.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'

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

describe('startSync when something outside its guarded calls throws', () => {
  it('says failed, logs the error and stops retrying when a send throws', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000 })
    const error = throwOnNextPut(server, EXERCISES)
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('failed')
    expect(logged).toEqual([['Sync failed', error]])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('keeps sending later changes, but says failed until the next start', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const storage = memoryStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000 })
    throwOnNextPut(server, EXERCISES)
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    sync.storage.setItem(PLANS, '"q"')
    await vi.advanceTimersByTimeAsync(10)
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(server.stores.get(PLANS)).toEqual({ doc: '"q"', rev: 2 })
    expect(sync.status()).toBe('failed')
    const again = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(again.status()).toBe('connected')
  })

  it('says failed, not offline, when reading the server’s answer at the start throws', async () => {
    const server = fakeServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    const storage = memoryStorage()
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    const error = throwOnNextList(server)
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, retryMs: 1000 })
    expect(sync.status()).toBe('failed')
    expect(logged).toEqual([['Sync failed', error]])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('says failed, not offline, when asking a silent server again throws', async () => {
    const server = fakeServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    const storage = memoryStorage()
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    server.up = false
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, retryMs: 1000 })
    expect(sync.status()).toBe('offline')
    server.up = true
    const error = throwOnNextList(server)
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('failed')
    expect(logged).toEqual([['Sync failed', error]])
  })

  it('shows a conflict over failed, and failed over offline', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const storage = memoryStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(PLANS, '"q"')
    throwOnNextPut(server, PLANS)
    await sync.flush()
    server.up = false
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(sync.status()).toBe('failed')
    server.up = true
    server.stores.set(EXERCISES, { doc: '"other device"', rev: 2 })
    await sync.flush()
    expect(sync.status()).toBe('conflict')
  })

  it('shows a conflict found in the same send that then throws', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const storage = memoryStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    sync.storage.setItem(PLANS, '"q"')
    server.stores.set(EXERCISES, { doc: '"other device"', rev: 2 })
    const error = throwOnNextPut(server, PLANS)
    await sync.flush()
    expect(sync.status()).toBe('conflict')
    expect(logged).toEqual([['Sync failed', error]])
  })

  it('keeps the revision of a store sent before the error, so the next start takes a newer copy', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const storage = memoryStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    sync.storage.setItem(PLANS, '"q"')
    throwOnNextPut(server, PLANS)
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    server.stores.set(EXERCISES, { doc: '"other device"', rev: 3 })
    const again = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(again.storage.getItem(EXERCISES)).toBe('"other device"')
    expect(again.status()).toBe('connected')
  })
})
