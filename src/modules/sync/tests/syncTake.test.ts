import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fullStorage, memoryStorage } from '../../storage/memoryStorage.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { fakeServer } from './syncFixtures.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import type { StorageWarningReporter } from '../../storage/warning.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../../storage/addresses.ts'

let page: StorageWarningReporter
beforeEach(() => {
  page = createStorageWarning()
})

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('a server copy this browser cannot take', () => {
  it('leaves a never-synced local copy in place when the storage refuses to keep it aside, and says conflict and storage full', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 }, [EXERCISES]: { doc: '"e"', rev: 1 } })
    const storage = fullStorage({ [PLANS]: '{"v":"local"}' })
    storage.refuse = (key) => key.startsWith(`${PLANS}:unsynced:`)
    expect(page.storageFull()).toBe(false)
    const sync = await startSync({ storage, warning: page, fetch: server.fetch, ...SYNC_TIMINGS })
    expect(storage.data[PLANS]).toBe('{"v":"local"}')
    expect(storage.data[EXERCISES]).toBe('"e"')
    expect(sync.status()).toBe('conflict')
    expect(page.storageFull()).toBe(true)
    expect(server.stores.get(PLANS)).toEqual({ doc: '{"v":"server"}', rev: 3 })
  })

  it('keeps the never-synced copy and takes the server’s once a reload after Recarregar has room', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
    const server = fakeServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 } })
    const storage = fullStorage({ [PLANS]: '{"v":"local"}' })
    storage.refuse = (key) => key.startsWith(`${PLANS}:unsynced:`)
    const first = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    first.storage.setItem(PLANS, '{"v":"local, edited"}')
    await first.flush()
    expect(server.stores.get(PLANS)).toEqual({ doc: '{"v":"server"}', rev: 3 })
    first.dropConflicts()
    storage.refuse = () => false
    const second = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(second.status()).toBe('connected')
    expect(storage.data[PLANS]).toBe('{"v":"server"}')
    expect(storage.data[`${PLANS}:unsynced:2026-10-06T08:00:00.000Z`]).toBe('{"v":"local, edited"}')
  })

  it('keeps the never-synced copy when a second device writes the store before this browser starts again with room', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
    const server = fakeServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 } })
    const storage = fullStorage({ [PLANS]: '{"v":"local"}' })
    storage.refuse = (key) => key.startsWith(`${PLANS}:unsynced:`)
    const first = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    const other = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 0 })
    other.storage.setItem(PLANS, '{"v":"other device"}')
    await other.flush()
    first.dropConflicts()
    storage.refuse = () => false
    const again = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(again.status()).toBe('connected')
    expect(storage.data[PLANS]).toBe('{"v":"other device"}')
    expect(storage.data[`${PLANS}:unsynced:2026-10-06T08:00:00.000Z`]).toBe('{"v":"local"}')
  })

  it('keeps the old copy when the storage refuses the server’s newer one, and says conflict and storage full', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"one"', rev: 1 } })
    const storage = fullStorage()
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    server.stores.set(EXERCISES, { doc: '"two, from another device"', rev: 2 })
    storage.refuse = (key) => key === EXERCISES
    expect(page.storageFull()).toBe(false)
    const sync = await startSync({ storage, warning: page, fetch: server.fetch, ...SYNC_TIMINGS })
    expect(storage.data[EXERCISES]).toBe('"one"')
    expect(sync.status()).toBe('conflict')
    expect(page.storageFull()).toBe(true)
  })

  it('does not send a change made on the old copy, and a reload after Recarregar keeps it aside before taking the server’s', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"one"', rev: 1 } })
    const storage = fullStorage()
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    server.stores.set(EXERCISES, { doc: '"two"', rev: 2 })
    storage.refuse = (key) => key === EXERCISES
    const first = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    storage.refuse = () => false
    first.storage.setItem(EXERCISES, '"one, edited"')
    await first.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"two"', rev: 2 })
    first.dropConflicts()
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(storage.data[EXERCISES]).toBe('"two"')
    expect(Object.entries(storage.data).filter(([k]) => k.startsWith(`${EXERCISES}:unsynced:`)).map(([, v]) => v)).toEqual(['"one, edited"'])
  })
})

describe('a local copy whose synced text this browser has no record of at its rev', () => {
  const META = DEVICE_ADDRESS.sync
  const startedBefore = () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"other device"', rev: 2 } })
    const storage = fullStorage({ [EXERCISES]: '"changed, bookkeeping lost"', [META]: JSON.stringify({ revs: { [EXERCISES]: 1 }, pending: [], fresh: [] }) })
    return { server, storage }
  }

  it('is kept aside before the server’s copy replaces it, as at the first start of this build', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
    const { server, storage } = startedBefore()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(sync.status()).toBe('connected')
    expect(storage.data[EXERCISES]).toBe('"other device"')
    expect(storage.data[`${EXERCISES}:unsynced:2026-10-06T08:00:00.000Z`]).toBe('"changed, bookkeeping lost"')
  })

  it('stays in place and conflicts when the storage refuses to keep it aside', async () => {
    const { server, storage } = startedBefore()
    storage.refuse = (key) => key.startsWith(`${EXERCISES}:unsynced:`)
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(sync.status()).toBe('conflict')
    expect(storage.data[EXERCISES]).toBe('"changed, bookkeeping lost"')
  })
})
