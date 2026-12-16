import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { memoryStoreServer } from '../../store-server/testing.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../../storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises
const TIMINGS = { ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000 }

const unsyncedCopies = (storage: { data: Record<string, string> }) => Object.keys(storage.data).filter((key) => key.includes(':unsynced:'))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

async function openedOffline() {
  const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
  const storage = memoryStorage({})
  await startSync({ storage, warning: createStorageWarning(), server, ...TIMINGS })
  server.down = true
  const sync = await startSync({ storage, warning: createStorageWarning(), server, ...TIMINGS })
  expect(sync.status()).toBe('offline')
  return { server, storage, sync }
}

describe('a page that opened while the server did not answer', () => {
  it('finds a store another device changed meanwhile when the server answers, so a reload takes it with no conflict', async () => {
    const { server, storage, sync } = await openedOffline()
    server.saveAsAnotherDevice(EXERCISES, '"other device"')
    server.down = false
    await vi.advanceTimersByTimeAsync(TIMINGS.retryMs)
    expect(sync.status()).toBe('conflict')
    expect(storage.data[EXERCISES]).toBe('"a"')
    expect(server.saves).toEqual([])
    sync.dropConflicts()
    const again = await startSync({ storage, warning: createStorageWarning(), server, ...TIMINGS })
    expect(storage.data[EXERCISES]).toBe('"other device"')
    expect(unsyncedCopies(storage)).toEqual([])
    again.storage.setItem(EXERCISES, '"edited after the reload"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    expect(again.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"edited after the reload"', rev: 3 })
  })

  it('says connected when nothing changed elsewhere, and sends a later change on the revision it holds', async () => {
    const { server, sync } = await openedOffline()
    server.down = false
    await vi.advanceTimersByTimeAsync(TIMINGS.retryMs)
    expect(sync.status()).toBe('connected')
    sync.storage.setItem(PLANS, '"q"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(PLANS)).toEqual({ doc: '"q"', rev: 2 })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('sends a change made while offline once the server answers, beside a store another device changed', async () => {
    const { server, storage, sync } = await openedOffline()
    sync.storage.setItem(PLANS, '"offline edit"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    server.saveAsAnotherDevice(EXERCISES, '"other device"')
    server.down = false
    await vi.advanceTimersByTimeAsync(TIMINGS.retryMs)
    expect(server.stores.get(PLANS)).toEqual({ doc: '"offline edit"', rev: 2 })
    expect(sync.status()).toBe('conflict')
    expect(JSON.parse(storage.data[DEVICE_ADDRESS.sync]).pending).toEqual([])
  })

  it('takes the revision of a store whose text the server holds too, so a later change to it does not conflict', async () => {
    const server = memoryStoreServer({})
    const storage = memoryStorage({ [EXERCISES]: '"same"' })
    server.down = true
    const sync = await startSync({ storage, warning: createStorageWarning(), server, ...TIMINGS })
    server.saveAsAnotherDevice(EXERCISES, '"same"')
    server.down = false
    await vi.advanceTimersByTimeAsync(TIMINGS.retryMs)
    expect(sync.status()).toBe('connected')
    sync.storage.setItem(EXERCISES, '"edited"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"edited"', rev: 2 })
  })
})

describe('dropConflicts', () => {
  it('leaves no store blocked: the status clears and a later change to that store is sent again', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...TIMINGS })
    server.saveAsAnotherDevice(EXERCISES, '"other device"')
    sync.storage.setItem(EXERCISES, '"here"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    expect(sync.status()).toBe('conflict')
    sync.dropConflicts()
    expect(sync.status()).toBe('connected')
    sync.storage.setItem(EXERCISES, '"here, again"')
    await vi.advanceTimersByTimeAsync(TIMINGS.debounceMs)
    expect(server.saves).toEqual([EXERCISES, EXERCISES])
  })
})
