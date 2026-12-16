import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { memoryStoreServer } from '../../store-server/testing.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises
const EQUIPMENT = STORE_ADDRESS.equipment
const TIMINGS = { ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000, brokenRetryMs: 5000 }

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

describe('startSync when the server answers with an error', () => {
  it('says broken, not offline, when the list at the start answers with an error, and logs the status once', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    server.broken = true
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...TIMINGS })
    expect(sync.status()).toBe('broken')
    await vi.advanceTimersByTimeAsync(5000)
    expect(sync.status()).toBe('broken')
    expect(logged).toEqual([['Sync: the server answered with an error', 500, null]])
  })

  it('asks again at the slower broken pace, and connects once the server answers', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '"p"', rev: 1 } })
    server.broken = true
    const sync = await startSync({ storage: memoryStorage({ [PLANS]: '"p"' }), warning: createStorageWarning(), server, ...TIMINGS })
    server.broken = false
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('broken')
    await vi.advanceTimersByTimeAsync(4000)
    expect(sync.status()).toBe('connected')
  })

  it('logs once when several stores answer with an error in one send, and again after the server answered', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"a"', rev: 1 }, [EQUIPMENT]: { doc: '"a"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...TIMINGS, debounceMs: 60_000 })
    server.broken = true
    for (const key of [EXERCISES, PLANS, EQUIPMENT]) sync.storage.setItem(key, '"b"')
    await sync.flush()
    await sync.flush()
    expect(sync.status()).toBe('broken')
    expect(logged).toHaveLength(1)
    server.broken = false
    await sync.flush()
    expect(sync.status()).toBe('connected')
    server.broken = true
    sync.storage.setItem(PLANS, '"c"')
    await sync.flush()
    expect(logged).toHaveLength(2)
  })

  it('logs a server error once under a refused change, whose line stays', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...TIMINGS, debounceMs: 60_000 })
    server.refused.add(PLANS)
    server.brokenStores.add(EXERCISES)
    sync.storage.setItem(PLANS, '"q"')
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    await sync.flush()
    await sync.flush()
    expect(sync.status()).toBe('refused')
    expect(logged.map(([, status]) => status)).toEqual([500])
  })

  it('shows a conflict over broken', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...TIMINGS, debounceMs: 60_000 })
    server.brokenStores.add(PLANS)
    server.saveAsAnotherDevice(EXERCISES, '"other device"')
    sync.storage.setItem(PLANS, '"q"')
    await sync.flush()
    expect(sync.status()).toBe('broken')
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(sync.status()).toBe('conflict')
  })
})
