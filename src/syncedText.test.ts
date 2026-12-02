import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fullStorage, memoryStorage } from './domain/memoryStorage.ts'
import { startSync } from './sync.ts'
import { fakeServer } from './syncFixtures.ts'
import { createStorageSession } from './domain/storageSession.ts'
import type { StorageSession } from './domain/storageSession.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

const EXERCISES = 'workout-tracking:exercises'
const META = 'workout-tracking:sync'

const counting = (server: ReturnType<typeof fakeServer>) => {
  const puts: string[] = []
  const fetch = (url: string | URL | Request, init?: RequestInit) => {
    if (init?.method === 'PUT') puts.push(String(url))
    return server.fetch(url, init)
  }
  return { stores: server.stores, puts, fetch }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

async function changeWithLostBookkeeping() {
  const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
  const storage = fullStorage()
  await startSync({ storage, session: page, fetch: server.fetch })
  const sync = await startSync({ storage, session: page, fetch: server.fetch, debounceMs: 60_000 })
  server.up = false
  storage.refuse = (key) => key === META
  sync.storage.setItem(EXERCISES, '"edited offline"')
  await sync.flush()
  expect(JSON.parse(storage.data[META]).pending).toEqual([])
  storage.refuse = () => false
  server.up = true
  return { server, storage }
}

describe('a change whose sync bookkeeping the storage refused', () => {
  it('says the storage is full until a later write of the bookkeeping succeeds', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = fullStorage()
    const sync = await startSync({ storage, session: page, fetch: server.fetch, debounceMs: 60_000 })
    storage.refuse = (key) => key === META
    sync.storage.setItem(EXERCISES, '"b"')
    expect(page.storageFull()).toBe(true)
    storage.refuse = () => false
    await sync.flush()
    expect(page.storageFull()).toBe(false)
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
  })

  it('is sent at the next start, since the text differs from the one last synced', async () => {
    const { server, storage } = await changeWithLostBookkeeping()
    const sync = await startSync({ storage, session: page, fetch: server.fetch })
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"edited offline"', rev: 2 })
    expect(storage.data[EXERCISES]).toBe('"edited offline"')
  })

  it('conflicts instead of being overwritten when another device changed the store before the next start', async () => {
    const { server, storage } = await changeWithLostBookkeeping()
    server.stores.set(EXERCISES, { doc: '"other device"', rev: 2 })
    const sync = await startSync({ storage, session: page, fetch: server.fetch })
    expect(sync.status()).toBe('conflict')
    expect(storage.data[EXERCISES]).toBe('"edited offline"')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"other device"', rev: 2 })
  })

  it('reaches a second device that starts after this browser’s next start', async () => {
    const { server, storage } = await changeWithLostBookkeeping()
    await startSync({ storage, session: page, fetch: server.fetch })
    const other = memoryStorage()
    await startSync({ storage: other, session: page, fetch: server.fetch })
    expect(other.data[EXERCISES]).toBe('"edited offline"')
  })
})

describe('the synced text', () => {
  it('sends nothing at a start when the store is as last synced', async () => {
    const server = counting(fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } }))
    const storage = memoryStorage()
    await startSync({ storage, session: page, fetch: server.fetch })
    await startSync({ storage, session: page, fetch: server.fetch })
    expect(server.puts).toEqual([])
  })

  it('is ignored when it was recorded at another rev than the bookkeeping’s, as after an older build took a newer copy', async () => {
    const server = counting(fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } }))
    const storage = memoryStorage()
    await startSync({ storage, session: page, fetch: server.fetch })
    server.stores.set(EXERCISES, { doc: '"b"', rev: 2 })
    storage.data[EXERCISES] = '"b"'
    storage.data[META] = JSON.stringify({ ...JSON.parse(storage.data[META]), revs: { [EXERCISES]: 2 } })
    const sync = await startSync({ storage, session: page, fetch: server.fetch })
    expect(server.puts).toEqual([])
    expect(sync.status()).toBe('connected')
  })

  it('is ignored when its device key is missing or not a version this build reads', async () => {
    for (const synced of [undefined, '{nope', JSON.stringify({ version: 2, stores: {} })]) {
      const server = counting(fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } }))
      const storage = memoryStorage({ [EXERCISES]: '"a"', [META]: JSON.stringify({ revs: { [EXERCISES]: 1 }, pending: [], fresh: [] }) })
      if (synced !== undefined) storage.data['workout-tracking:synced-text'] = synced
      await startSync({ storage, session: page, fetch: server.fetch })
      expect(server.puts).toEqual([])
    }
  })
})
