import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { fullStorage } from '../../storage/testing.ts'
import { startSync, SYNC_TIMINGS } from '../sync.ts'
import { memoryStoreServer } from '../../store-server/testing.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import type { StorageWarningReporter } from '../../storage/warning.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../../storage/addresses.ts'

let page: StorageWarningReporter
beforeEach(() => {
  page = createStorageWarning()
})

const EXERCISES = STORE_ADDRESS.exercises
const META = DEVICE_ADDRESS.sync

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

async function changeWithLostBookkeeping() {
  const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
  const storage = fullStorage({})
  await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
  const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS, debounceMs: 60_000 })
  server.down = true
  storage.refuse = (key) => key === META
  sync.storage.setItem(EXERCISES, '"edited offline"')
  await sync.flush()
  expect(JSON.parse(storage.data[META]).pending).toEqual([])
  storage.refuse = () => false
  server.down = false
  return { server, storage }
}

describe('a change whose sync bookkeeping the storage refused', () => {
  it('says the storage is full until a later write of the bookkeeping succeeds', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = fullStorage({})
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS, debounceMs: 60_000 })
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
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    expect(sync.status()).toBe('connected')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"edited offline"', rev: 2 })
    expect(storage.data[EXERCISES]).toBe('"edited offline"')
  })

  it('conflicts instead of being overwritten when another device changed the store before the next start', async () => {
    const { server, storage } = await changeWithLostBookkeeping()
    server.saveAsAnotherDevice(EXERCISES, '"other device"')
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    expect(sync.status()).toBe('conflict')
    expect(storage.data[EXERCISES]).toBe('"edited offline"')
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"other device"', rev: 2 })
  })

  it('reaches a second device that starts after this browser’s next start', async () => {
    const { server, storage } = await changeWithLostBookkeeping()
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    const other = memoryStorage({})
    await startSync({ storage: other, warning: page, server, ...SYNC_TIMINGS })
    expect(other.data[EXERCISES]).toBe('"edited offline"')
  })
})

describe('the synced text', () => {
  it('sends nothing at a start when the store is as last synced', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({})
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    expect(server.saves).toEqual([])
  })

  it('is ignored when it was recorded at another rev than the bookkeeping’s, as after an older build took a newer copy', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({})
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    server.saveAsAnotherDevice(EXERCISES, '"b"')
    storage.data[EXERCISES] = '"b"'
    storage.data[META] = JSON.stringify({ ...JSON.parse(storage.data[META]), revs: { [EXERCISES]: 2 } })
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    expect(server.saves).toEqual([])
    expect(sync.status()).toBe('connected')
  })

  it('is ignored when its device key is missing or not a version this build reads', async () => {
    for (const synced of [undefined, '{nope', JSON.stringify({ version: 2, stores: {} })]) {
      const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
      const storage = memoryStorage({ [EXERCISES]: '"a"', [META]: JSON.stringify({ revs: { [EXERCISES]: 1 }, pending: [], fresh: [] }) })
      if (synced !== undefined) storage.data[DEVICE_ADDRESS.syncedText] = synced
      await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
      expect(server.saves).toEqual([])
    }
  })
})

describe('a raw write with no synced text at its rev', () => {
  const unsyncedTexts = (data: Record<string, string>) => Object.entries(data).filter(([key]) => key.includes(':unsynced:')).map(([, text]) => text)

  async function rawWriteWithoutSyncedText() {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({})
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    delete storage.data[DEVICE_ADDRESS.syncedText]
    storage.data[EXERCISES] = '"raw"'
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    return { server, storage }
  }

  it('is not named in have= at the next start, so the server sends its full text', async () => {
    const { server } = await rawWriteWithoutSyncedText()
    expect(server.lists).toEqual([{}, {}])
  })

  it('is kept under :unsynced: at the next start, unsent, as the server’s copy replaces it', async () => {
    const { server, storage } = await rawWriteWithoutSyncedText()
    expect(server.saves).toEqual([])
    expect(storage.data[EXERCISES]).toBe('"a"')
    expect(unsyncedTexts(storage.data)).toEqual(['"raw"'])
  })

  it('stays kept aside after the server’s next change replaces the store', async () => {
    const { server, storage } = await rawWriteWithoutSyncedText()
    server.saveAsAnotherDevice(EXERCISES, '"other device"')
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    expect(sync.status()).toBe('connected')
    expect(storage.data[EXERCISES]).toBe('"other device"')
    expect(unsyncedTexts(storage.data)).toEqual(['"raw"'])
  })
})
