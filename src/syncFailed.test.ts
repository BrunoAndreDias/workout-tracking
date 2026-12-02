import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from './domain/memoryStorage.ts'
import { startSync } from './sync.ts'
import { fakeServer } from './syncFixtures.ts'
import { createStorageSession } from './domain/storageSession.ts'

const PLANS = 'workout-tracking:workout-plans'
const EXERCISES = 'workout-tracking:exercises'

function failingReads(initial: Record<string, string> = {}) {
  const storage = memoryStorage(initial)
  const read = storage.getItem
  const fault = { key: '', error: new Error('getItem broke') }
  storage.getItem = (key: string) => {
    if (key !== fault.key) return read(key)
    fault.key = ''
    throw fault.error
  }
  return { storage, fault }
}

let logged: unknown[][]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  logged = []
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(args))
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('startSync when its own code throws', () => {
  it('says failed, logs the error and stops retrying when a send throws', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const { storage, fault } = failingReads()
    const sync = await startSync({ storage, health: createStorageSession(), fetch: server.fetch, debounceMs: 10, retryMs: 1000 })
    sync.storage.setItem(EXERCISES, '"b"')
    fault.key = EXERCISES
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('failed')
    expect(logged).toEqual([['Sync failed', fault.error]])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('keeps sending later changes, but says failed until the next start', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const { storage, fault } = failingReads()
    const sync = await startSync({ storage, health: createStorageSession(), fetch: server.fetch, debounceMs: 10, retryMs: 1000 })
    sync.storage.setItem(EXERCISES, '"b"')
    fault.key = EXERCISES
    await vi.advanceTimersByTimeAsync(10)
    sync.storage.setItem(PLANS, '"q"')
    await vi.advanceTimersByTimeAsync(10)
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(server.stores.get(PLANS)).toEqual({ doc: '"q"', rev: 2 })
    expect(sync.status()).toBe('failed')
    const again = await startSync({ storage, health: createStorageSession(), fetch: server.fetch })
    expect(again.status()).toBe('connected')
  })

  it('says failed, not offline, when reading the server’s answer at the start throws', async () => {
    const server = fakeServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    const { storage, fault } = failingReads()
    await startSync({ storage, health: createStorageSession(), fetch: server.fetch })
    const request = async (url: string | URL | Request, init?: RequestInit) => {
      const res = await server.fetch(url, init)
      fault.key = PLANS
      return res
    }
    const sync = await startSync({ storage, health: createStorageSession(), fetch: request, retryMs: 1000 })
    expect(sync.status()).toBe('failed')
    expect(logged).toEqual([['Sync failed', fault.error]])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('says failed, not offline, when asking a silent server again throws', async () => {
    const server = fakeServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    const { storage, fault } = failingReads()
    await startSync({ storage, health: createStorageSession(), fetch: server.fetch })
    server.up = false
    const sync = await startSync({ storage, health: createStorageSession(), fetch: server.fetch, retryMs: 1000 })
    expect(sync.status()).toBe('offline')
    server.up = true
    fault.key = PLANS
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('failed')
    expect(logged).toEqual([['Sync failed', fault.error]])
  })

  it('shows a conflict over failed, and failed over offline', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const { storage, fault } = failingReads()
    const sync = await startSync({ storage, health: createStorageSession(), fetch: server.fetch, debounceMs: 60_000 })
    sync.storage.setItem(PLANS, '"q"')
    fault.key = PLANS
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
    const { storage, fault } = failingReads()
    const sync = await startSync({ storage, health: createStorageSession(), fetch: server.fetch, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    sync.storage.setItem(PLANS, '"q"')
    server.stores.set(EXERCISES, { doc: '"other device"', rev: 2 })
    fault.key = PLANS
    await sync.flush()
    expect(sync.status()).toBe('conflict')
    expect(logged).toEqual([['Sync failed', fault.error]])
  })

  it('keeps the revision of a store sent before the error, so the next start takes a newer copy', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const { storage, fault } = failingReads()
    const sync = await startSync({ storage, health: createStorageSession(), fetch: server.fetch, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    sync.storage.setItem(PLANS, '"q"')
    fault.key = PLANS
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    server.stores.set(EXERCISES, { doc: '"other device"', rev: 3 })
    const again = await startSync({ storage, health: createStorageSession(), fetch: server.fetch })
    expect(again.storage.getItem(EXERCISES)).toBe('"other device"')
    expect(again.status()).toBe('connected')
  })
})
