import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { memoryStoreServer } from '../../store-server/testing.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../../storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises
const THEME = DEVICE_ADDRESS.theme
const EQUIPMENT = STORE_ADDRESS.equipment

const revs = (storage: { data: Record<string, string> }) => JSON.parse(storage.data[DEVICE_ADDRESS.sync]).revs

const expectServerErrors = () => vi.spyOn(console, 'error').mockImplementation(() => undefined)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('startSync', () => {
  it('treats an empty local store as absent: it neither sends it nor keeps it aside, and takes the server’s copy', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 } })
    const storage = memoryStorage({ [PLANS]: '', [EXERCISES]: '' })
    const sync = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(storage.data[PLANS]).toBe('{"v":"server"}')
    expect(server.stores.has(EXERCISES)).toBe(false)
    expect(Object.keys(storage.data).filter((key) => key.includes(':unsynced:'))).toEqual([])
    expect(sync.status()).toBe('connected')
  })

  it('replaces a local store with the server copy, which wins', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 } })
    const storage = memoryStorage({ [PLANS]: '{"v":"local"}' })
    const sync = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(storage.data[PLANS]).toBe('{"v":"server"}')
    expect(server.stores.get(PLANS)).toEqual({ doc: '{"v":"server"}', rev: 3 })
    expect(sync.status()).toBe('connected')
  })

  it('keeps a never-synced browser’s own copy aside, unsent, before taking the server’s', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
    const server = memoryStoreServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 }, [EXERCISES]: { doc: '"same"', rev: 1 } })
    const storage = memoryStorage({ [PLANS]: '{"v":"local"}', [EXERCISES]: '"same"' })
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    const { [DEVICE_ADDRESS.sync]: _meta, [DEVICE_ADDRESS.syncedText]: _synced, ...docs } = storage.data
    expect(docs).toEqual({
      [PLANS]: '{"v":"server"}',
      [EXERCISES]: '"same"',
      [`${PLANS}:unsynced:2026-10-06T08:00:00.000Z`]: '{"v":"local"}',
    })
    expect(Object.fromEntries(server.stores)).toEqual({ [PLANS]: { doc: '{"v":"server"}', rev: 3 }, [EXERCISES]: { doc: '"same"', rev: 1 } })
  })

  it('keeps no copy when a synced browser takes another device’s newer copy', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"v":"one"}', rev: 1 } })
    const storage = memoryStorage({})
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    server.saveAsAnotherDevice(PLANS, '{"v":"two"}')
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    const { [DEVICE_ADDRESS.sync]: _meta, [DEVICE_ADDRESS.syncedText]: _synced, ...docs } = storage.data
    expect(docs).toEqual({ [PLANS]: '{"v":"two"}' })
  })

  it('reads a rev the server never sends, such as 0, as no rev: a change made on it conflicts instead of being refused', async () => {
    for (const rev of [0, -1]) {
      const server = memoryStoreServer({ [EXERCISES]: { doc: '"server"', rev: 1 } })
      const storage = memoryStorage({ [EXERCISES]: '"edited"', [DEVICE_ADDRESS.sync]: JSON.stringify({ revs: { [EXERCISES]: rev }, pending: [EXERCISES], fresh: [] }) })
      const sync = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
      expect(sync.status()).toBe('conflict')
      expect(revs(storage)).toEqual({})
    }
  })

  it('uploads a store only this browser has', async () => {
    const server = memoryStoreServer({})
    const storage = memoryStorage({ [EXERCISES]: '{"version":1,"entries":[]}', [THEME]: 'dark' })
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(Object.fromEntries(server.stores)).toEqual({ [EXERCISES]: { doc: '{"version":1,"entries":[]}', rev: 1 } })
  })

  it('sends the first write of a store neither side had', async () => {
    const server = memoryStoreServer({})
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(PLANS, '{"name":"Plano do Bruno"}')
    await sync.flush()
    expect(Object.fromEntries(server.stores)).toEqual({ [PLANS]: { doc: '{"name":"Plano do Bruno"}', rev: 1 } })
  })

  it('keeps a first write it could not send, rather than taking the copy another device sent meanwhile', async () => {
    const server = memoryStoreServer({})
    const storage = memoryStorage({})
    const first = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    server.down = true
    first.storage.setItem(PLANS, '{"name":"Plano do Bruno"}')
    await first.flush()
    server.down = false
    server.saveAsAnotherDevice(PLANS, '{"name":"Plano do telemóvel"}')
    const second = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(storage.data[PLANS]).toBe('{"name":"Plano do Bruno"}')
    expect(second.status()).toBe('conflict')
  })

  it('keeps aside a store an older build listed as the app’s default before the server’s copy replaces it', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
    const server = memoryStoreServer({ [PLANS]: { doc: '{"name":"Plano do telemóvel"}', rev: 2 } })
    const storage = memoryStorage({ [PLANS]: '{"name":"Plano do Bruno"}', [DEVICE_ADDRESS.sync]: JSON.stringify({ revs: {}, pending: [], fresh: [PLANS] }) })
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(storage.data[PLANS]).toBe('{"name":"Plano do telemóvel"}')
    expect(storage.data[`${PLANS}:unsynced:2026-10-06T08:00:00.000Z`]).toBe('{"name":"Plano do Bruno"}')
  })

  it('uploads a default an older build left unsent, so a browser that starts later keeps its own copy aside', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
    const server = memoryStoreServer({})
    const older = memoryStorage({ [PLANS]: '{"plans":[]}', [DEVICE_ADDRESS.sync]: JSON.stringify({ revs: {}, pending: [], fresh: [PLANS] }) })
    await startSync({ storage: older, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(Object.fromEntries(server.stores)).toEqual({ [PLANS]: { doc: '{"plans":[]}', rev: 1 } })
    const later = memoryStorage({ [PLANS]: '{"name":"Plano do Bruno"}' })
    await startSync({ storage: later, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(later.data[PLANS]).toBe('{"plans":[]}')
    expect(later.data[`${PLANS}:unsynced:2026-10-06T08:00:00.000Z`]).toBe('{"name":"Plano do Bruno"}')
  })

  it('starts offline and keeps the local copy when the server does not answer', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 } })
    server.down = true
    const storage = memoryStorage({ [PLANS]: '{"v":"local"}' })
    const sync = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(sync.status()).toBe('offline')
    expect(storage.data[PLANS]).toBe('{"v":"local"}')
  })

  it('sends each change to a store, and never a device-local key', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    sync.storage.setItem(THEME, 'dark')
    await sync.flush()
    expect(Object.fromEntries(server.stores)).toEqual({ [EXERCISES]: { doc: '"b"', rev: 2 } })
  })

  it('keeps a change made offline and sends it, not the server copy, at the next start', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({})
    const first = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    server.down = true
    first.storage.setItem(EXERCISES, '"offline edit"')
    await first.flush()
    expect(first.status()).toBe('offline')
    server.down = false
    const second = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(storage.data[EXERCISES]).toBe('"offline edit"')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"offline edit"', rev: 2 })
    expect(second.status()).toBe('connected')
  })

  it('stops at a conflict, and after dropConflicts the next start takes the other device’s copy', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({})
    const sync = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    server.saveAsAnotherDevice(EXERCISES, '"other device"')
    sync.storage.setItem(EXERCISES, '"here"')
    await sync.flush()
    expect(sync.status()).toBe('conflict')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"other device"', rev: 2 })
    sync.dropConflicts()
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(storage.data[EXERCISES]).toBe('"other device"')
  })
  it('downloads only the stores that changed since this browser last had them', async () => {
    const server = memoryStoreServer({ [PLANS]: { doc: '{"v":"one"}', rev: 1 }, [EXERCISES]: { doc: '{"s":1}', rev: 1 } })
    const storage = memoryStorage({})
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    server.saveAsAnotherDevice(EXERCISES, '{"s":2}')
    await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(server.lists).toEqual([{}, { [PLANS]: 1, [EXERCISES]: 1 }])
    expect(storage.data[PLANS]).toBe('{"v":"one"}')
    expect(storage.data[EXERCISES]).toBe('{"s":2}')
  })

  it('says broken when the first send answers with an error, and still starts and sends later', async () => {
    const logged = expectServerErrors()
    const server = memoryStoreServer({})
    server.brokenStores.add(EXERCISES)
    const storage = memoryStorage({ [EXERCISES]: '"local"' })
    const sync = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    expect(sync.status()).toBe('broken')
    await sync.flush()
    expect(sync.status()).toBe('broken')
    server.brokenStores.clear()
    await sync.flush()
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"local"', rev: 1 })
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it('keeps the last good rev while a send answers with an error', async () => {
    const logged = expectServerErrors()
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({})
    const sync = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    server.brokenStores.add(EXERCISES)
    await sync.flush()
    await sync.flush()
    expect(sync.status()).toBe('broken')
    expect(revs(storage)).toEqual({ [EXERCISES]: 1 })
    server.brokenStores.clear()
    await sync.flush()
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(revs(storage)).toEqual({ [EXERCISES]: 2 })
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it('retries while offline, sends the waiting change once the server answers, and stops retrying', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000 })
    server.down = true
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('offline')
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('offline')
    server.down = false
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('after a start the server did not answer, retries until it answers, then asks for a reload instead of refreshing a store under the page', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    server.down = true
    const storage = memoryStorage({})
    const sync = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS, retryMs: 1000 })
    expect(sync.status()).toBe('offline')
    const seen: string[] = []
    sync.subscribe(() => seen.push(sync.status()))
    server.down = false
    await vi.advanceTimersByTimeAsync(1000)
    expect(seen).toEqual(['conflict'])
    expect(storage.data[EXERCISES]).toBeUndefined()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('says refused when the server refuses a change, and never sends that store again until the next start', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    server.refused.add(EXERCISES)
    const storage = memoryStorage({})
    const sync = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000 })
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('refused')
    expect(server.saves).toEqual([EXERCISES])
    sync.storage.setItem(EXERCISES, '"c"')
    await vi.advanceTimersByTimeAsync(5000)
    await sync.flush()
    expect(server.saves).toEqual([EXERCISES])
    expect(JSON.parse(storage.data[DEVICE_ADDRESS.sync]).pending).toEqual([EXERCISES])
    sync.storage.setItem(PLANS, '"q"')
    await vi.advanceTimersByTimeAsync(10)
    expect(server.stores.get(PLANS)).toEqual({ doc: '"q"', rev: 2 })
    expect(sync.status()).toBe('refused')
    server.down = true
    sync.storage.setItem(PLANS, '"r"')
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('refused')
    expect(vi.getTimerCount()).toBe(0)
    server.down = false
    const again = await startSync({ storage, warning: createStorageWarning(), server, ...SYNC_TIMINGS })
    expect(server.saves.filter((key) => key === EXERCISES)).toHaveLength(2)
    expect(again.status()).toBe('refused')
  })

  it('says broken on a server error and retries at the broken pace until the server takes the change', async () => {
    const logged = expectServerErrors()
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    server.brokenStores.add(EXERCISES)
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000, brokenRetryMs: 3000 })
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('broken')
    server.brokenStores.clear()
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('broken')
    await vi.advanceTimersByTimeAsync(2000)
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it.each([
    [['conflict', 'refused', 'broken'], 'conflict'],
    [['refused', 'broken'], 'refused'],
    [['broken', 'ok'], 'broken'],
    [['ok'], 'connected'],
  ] as const)('ranks the outcomes %j of one send as %s', async (outcomes, status) => {
    const logged = expectServerErrors()
    const keys = [EXERCISES, PLANS, EQUIPMENT]
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"a"', rev: 1 }, [EQUIPMENT]: { doc: '"a"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    outcomes.forEach((outcome, i) => {
      if (outcome === 'conflict') server.saveAsAnotherDevice(keys[i], '"other device"')
      if (outcome === 'refused') server.refused.add(keys[i])
      if (outcome === 'broken') server.brokenStores.add(keys[i])
      sync.storage.setItem(keys[i], '"b"')
    })
    await sync.flush()
    expect(sync.status()).toBe(status)
    expect(logged).toHaveBeenCalledTimes(status === 'connected' ? 0 : 1)
  })

  it('shows a conflict over a refused change, and either over offline', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    server.refused.add(PLANS)
    const sync = await startSync({ storage: memoryStorage({}), warning: createStorageWarning(), server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(PLANS, '"q"')
    await sync.flush()
    expect(sync.status()).toBe('refused')
    server.saveAsAnotherDevice(EXERCISES, '"other device"')
    sync.storage.setItem(EXERCISES, '"here"')
    await sync.flush()
    expect(sync.status()).toBe('conflict')
  })
})
