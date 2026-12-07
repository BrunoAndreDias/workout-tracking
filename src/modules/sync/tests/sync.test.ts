import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { hang } from '../../../requestFixtures.ts'
import { fakeServer } from './syncFixtures.ts'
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
    const server = fakeServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 } })
    const storage = memoryStorage({ [PLANS]: '', [EXERCISES]: '' })
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(storage.data[PLANS]).toBe('{"v":"server"}')
    expect(server.stores.has(EXERCISES)).toBe(false)
    expect(Object.keys(storage.data).filter((key) => key.includes(':unsynced:'))).toEqual([])
    expect(sync.status()).toBe('connected')
  })

  it('replaces a local store with the server copy, which wins', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 } })
    const storage = memoryStorage({ [PLANS]: '{"v":"local"}' })
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(storage.data[PLANS]).toBe('{"v":"server"}')
    expect(server.stores.get(PLANS)).toEqual({ doc: '{"v":"server"}', rev: 3 })
    expect(sync.status()).toBe('connected')
  })

  it('keeps a never-synced browser’s own copy aside, unsent, before taking the server’s', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
    const server = fakeServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 }, [EXERCISES]: { doc: '"same"', rev: 1 } })
    const storage = memoryStorage({ [PLANS]: '{"v":"local"}', [EXERCISES]: '"same"' })
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    const { [DEVICE_ADDRESS.sync]: _meta, [DEVICE_ADDRESS.syncedText]: _synced, ...docs } = storage.data
    expect(docs).toEqual({
      [PLANS]: '{"v":"server"}',
      [EXERCISES]: '"same"',
      [`${PLANS}:unsynced:2026-10-06T08:00:00.000Z`]: '{"v":"local"}',
    })
    expect(Object.fromEntries(server.stores)).toEqual({ [PLANS]: { doc: '{"v":"server"}', rev: 3 }, [EXERCISES]: { doc: '"same"', rev: 1 } })
  })

  it('keeps no copy when a synced browser takes another device’s newer copy', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"one"}', rev: 1 } })
    const storage = memoryStorage()
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    server.stores.set(PLANS, { doc: '{"v":"two"}', rev: 2 })
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    const { [DEVICE_ADDRESS.sync]: _meta, [DEVICE_ADDRESS.syncedText]: _synced, ...docs } = storage.data
    expect(docs).toEqual({ [PLANS]: '{"v":"two"}' })
  })

  it('reads a rev the server never sends, such as 0, as no rev: a change made on it conflicts instead of being refused', async () => {
    for (const rev of [0, -1]) {
      const server = fakeServer({ [EXERCISES]: { doc: '"server"', rev: 1 } })
      const storage = memoryStorage({ [EXERCISES]: '"edited"', [DEVICE_ADDRESS.sync]: JSON.stringify({ revs: { [EXERCISES]: rev }, pending: [EXERCISES], fresh: [] }) })
      const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
      expect(sync.status()).toBe('conflict')
      expect(revs(storage)).toEqual({})
    }
  })

  it('uploads a store only this browser has', async () => {
    const server = fakeServer()
    const storage = memoryStorage({ [EXERCISES]: '{"version":1,"entries":[]}', [THEME]: 'dark' })
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(Object.fromEntries(server.stores)).toEqual({ [EXERCISES]: { doc: '{"version":1,"entries":[]}', rev: 1 } })
  })

  it('sends the first write of a store neither side had', async () => {
    const server = fakeServer()
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(PLANS, '{"name":"Plano do Bruno"}')
    await sync.flush()
    expect(Object.fromEntries(server.stores)).toEqual({ [PLANS]: { doc: '{"name":"Plano do Bruno"}', rev: 1 } })
  })

  it('keeps a first write it could not send, rather than taking the copy another device sent meanwhile', async () => {
    const server = fakeServer()
    const storage = memoryStorage()
    const first = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    server.up = false
    first.storage.setItem(PLANS, '{"name":"Plano do Bruno"}')
    await first.flush()
    server.up = true
    server.stores.set(PLANS, { doc: '{"name":"Plano do telemóvel"}', rev: 1 })
    const second = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(storage.data[PLANS]).toBe('{"name":"Plano do Bruno"}')
    expect(second.status()).toBe('conflict')
  })

  it('keeps aside a store an older build listed as the app’s default before the server’s copy replaces it', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
    const server = fakeServer({ [PLANS]: { doc: '{"name":"Plano do telemóvel"}', rev: 2 } })
    const storage = memoryStorage({ [PLANS]: '{"name":"Plano do Bruno"}', [DEVICE_ADDRESS.sync]: JSON.stringify({ revs: {}, pending: [], fresh: [PLANS] }) })
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(storage.data[PLANS]).toBe('{"name":"Plano do telemóvel"}')
    expect(storage.data[`${PLANS}:unsynced:2026-10-06T08:00:00.000Z`]).toBe('{"name":"Plano do Bruno"}')
  })

  it('uploads a default an older build left unsent, so a browser that starts later keeps its own copy aside', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
    const server = fakeServer()
    const older = memoryStorage({ [PLANS]: '{"plans":[]}', [DEVICE_ADDRESS.sync]: JSON.stringify({ revs: {}, pending: [], fresh: [PLANS] }) })
    await startSync({ storage: older, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(Object.fromEntries(server.stores)).toEqual({ [PLANS]: { doc: '{"plans":[]}', rev: 1 } })
    const later = memoryStorage({ [PLANS]: '{"name":"Plano do Bruno"}' })
    await startSync({ storage: later, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(later.data[PLANS]).toBe('{"plans":[]}')
    expect(later.data[`${PLANS}:unsynced:2026-10-06T08:00:00.000Z`]).toBe('{"name":"Plano do Bruno"}')
  })

  it('starts offline and keeps the local copy when the server does not answer', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"server"}', rev: 3 } })
    server.up = false
    const storage = memoryStorage({ [PLANS]: '{"v":"local"}' })
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(sync.status()).toBe('offline')
    expect(storage.data[PLANS]).toBe('{"v":"local"}')
  })

  it('sends each change to a store, and never a device-local key', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    sync.storage.setItem(THEME, 'dark')
    await sync.flush()
    expect(Object.fromEntries(server.stores)).toEqual({ [EXERCISES]: { doc: '"b"', rev: 2 } })
  })

  it('keeps a change made offline and sends it, not the server copy, at the next start', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage()
    const first = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    server.up = false
    first.storage.setItem(EXERCISES, '"offline edit"')
    await first.flush()
    expect(first.status()).toBe('offline')
    server.up = true
    const second = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(storage.data[EXERCISES]).toBe('"offline edit"')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"offline edit"', rev: 2 })
    expect(second.status()).toBe('connected')
  })

  it('stops at a conflict, and after dropConflicts the next start takes the other device’s copy', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    server.stores.set(EXERCISES, { doc: '"other device"', rev: 2 })
    sync.storage.setItem(EXERCISES, '"here"')
    await sync.flush()
    expect(sync.status()).toBe('conflict')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"other device"', rev: 2 })
    sync.dropConflicts()
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(storage.data[EXERCISES]).toBe('"other device"')
  })
  it('downloads only the stores that changed since this browser last had them', async () => {
    const server = fakeServer({ [PLANS]: { doc: '{"v":"one"}', rev: 1 }, [EXERCISES]: { doc: '{"s":1}', rev: 1 } })
    const storage = memoryStorage()
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    server.stores.set(EXERCISES, { doc: '{"s":2}', rev: 2 })
    server.pulls.length = 0
    await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    const body = await (await server.fetch(server.pulls[0])).json()
    expect(body).toEqual({ [PLANS]: { rev: 1 }, [EXERCISES]: { doc: '{"s":2}', rev: 2 } })
    expect(storage.data[PLANS]).toBe('{"v":"one"}')
    expect(storage.data[EXERCISES]).toBe('{"s":2}')
  })

  it('says broken on a 200 answer that is not JSON, and still starts and sends later', async () => {
    const logged = expectServerErrors()
    const server = fakeServer()
    server.answerPut = () => new Response('<html>', { status: 200 })
    const storage = memoryStorage({ [EXERCISES]: '"local"' })
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    expect(sync.status()).toBe('broken')
    await sync.flush()
    expect(sync.status()).toBe('broken')
    server.answerPut = () => null
    await sync.flush()
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"local"', rev: 1 })
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it('says broken on a 200 answer without a valid rev, and keeps the last good rev', async () => {
    const logged = expectServerErrors()
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(EXERCISES, '"b"')
    for (const bad of [{ rev: -1 }, { rev: 1.5 }, { rev: '2' }, {}, null]) {
      server.answerPut = () => Response.json(bad)
      await sync.flush()
      expect(sync.status()).toBe('broken')
      expect(revs(storage)).toEqual({ [EXERCISES]: 1 })
    }
    server.answerPut = () => null
    await sync.flush()
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it('goes offline when a request never answers, after its timeout', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const stuck = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: hang, ...SYNC_TIMINGS, pullTimeoutMs: 20 })
    expect(stuck.status()).toBe('offline')
    let hanging = false
    const request = (url: string | URL | Request, init?: RequestInit) => (hanging ? hang(url, init) : server.fetch(url, init))
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: request, ...SYNC_TIMINGS, debounceMs: 60_000, pushTimeoutMs: 20 })
    hanging = true
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(sync.status()).toBe('offline')
  })

  it('retries while offline, sends the waiting change once the server answers, and stops retrying', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000 })
    server.up = false
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('offline')
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('offline')
    server.up = true
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('after a failed start, retries until the server answers, then says connected', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    server.up = false
    const storage = memoryStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, retryMs: 1000 })
    expect(sync.status()).toBe('offline')
    const seen: string[] = []
    sync.subscribe(() => seen.push(sync.status()))
    server.up = true
    await vi.advanceTimersByTimeAsync(1000)
    expect(seen).toEqual(['connected'])
    expect(storage.data[EXERCISES]).toBeUndefined()
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([400, 404])('says refused on a %i to a change and never sends that store again until the next start', async (code) => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    server.answerPut = (key) => (key === EXERCISES ? Response.json({ error: 'no' }, { status: code }) : null)
    const storage = memoryStorage()
    const sync = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000 })
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('refused')
    expect(server.puts).toEqual([EXERCISES])
    sync.storage.setItem(EXERCISES, '"c"')
    await vi.advanceTimersByTimeAsync(5000)
    await sync.flush()
    expect(server.puts).toEqual([EXERCISES])
    expect(JSON.parse(storage.data[DEVICE_ADDRESS.sync]).pending).toEqual([EXERCISES])
    sync.storage.setItem(PLANS, '"q"')
    await vi.advanceTimersByTimeAsync(10)
    expect(server.stores.get(PLANS)).toEqual({ doc: '"q"', rev: 2 })
    expect(sync.status()).toBe('refused')
    server.up = false
    sync.storage.setItem(PLANS, '"r"')
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('refused')
    expect(vi.getTimerCount()).toBe(0)
    server.up = true
    const again = await startSync({ storage, warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS })
    expect(server.puts.filter((key) => key === EXERCISES)).toHaveLength(2)
    expect(again.status()).toBe('refused')
  })

  it('says broken on a 503 and retries at the broken pace until the server takes the change', async () => {
    const logged = expectServerErrors()
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    server.answerPut = () => new Response('busy', { status: 503 })
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 10, retryMs: 1000, brokenRetryMs: 3000 })
    sync.storage.setItem(EXERCISES, '"b"')
    await vi.advanceTimersByTimeAsync(10)
    expect(sync.status()).toBe('broken')
    server.answerPut = () => null
    await vi.advanceTimersByTimeAsync(1000)
    expect(sync.status()).toBe('broken')
    await vi.advanceTimersByTimeAsync(2000)
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it.each([
    [[409, 413, 503], 'conflict'],
    [[413, 503], 'refused'],
    [[503, 200], 'broken'],
    [[200], 'connected'],
  ] as const)('ranks the answers %j to one send as %s', async (codes, status) => {
    const logged = expectServerErrors()
    const keys: string[] = [EXERCISES, PLANS, EQUIPMENT]
    const server = fakeServer(Object.fromEntries(keys.map((key) => [key, { doc: '"a"', rev: 1 }])))
    server.answerPut = (key) => {
      const code = codes[keys.indexOf(key)]
      return code === 200 ? null : new Response(null, { status: code })
    }
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    codes.forEach((_code, i) => sync.storage.setItem(keys[i], '"b"'))
    await sync.flush()
    expect(sync.status()).toBe(status)
    expect(logged).toHaveBeenCalledTimes(status === 'connected' ? 0 : 1)
  })

  it('shows a conflict over a refused change, and either over offline', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 }, [PLANS]: { doc: '"p"', rev: 1 } })
    server.answerPut = (key) => (key === PLANS ? new Response(null, { status: 413 }) : null)
    const sync = await startSync({ storage: memoryStorage(), warning: createStorageWarning(), fetch: server.fetch, ...SYNC_TIMINGS, debounceMs: 60_000 })
    sync.storage.setItem(PLANS, '"q"')
    await sync.flush()
    expect(sync.status()).toBe('refused')
    server.stores.set(EXERCISES, { doc: '"other device"', rev: 2 })
    sync.storage.setItem(EXERCISES, '"here"')
    await sync.flush()
    expect(sync.status()).toBe('conflict')
  })
})
