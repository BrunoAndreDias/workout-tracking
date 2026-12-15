import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { failingStorage, fullStorage } from '../../storage/testing.ts'
import { openDeviceRecord } from '../deviceRecord.ts'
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
const SYNCED = DEVICE_ADDRESS.syncedText
const NOW = '2026-10-06T08:00:00.000Z'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime(new Date(NOW))
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('sync bookkeeping this build cannot read', () => {
  it.each([
    ['not JSON', '{nope', 'the stored text is JSON'],
    ['a field of the wrong shape', JSON.stringify({ revs: {}, pending: 'x', fresh: [] }), 'the stored document has the stored shape'],
  ])('is logged once with why it was refused: %s', async (_, text, rule) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = memoryStorage({ [META]: text })
    await startSync({ storage, warning: page, server: memoryStoreServer({}), ...SYNC_TIMINGS })
    expect(log.mock.calls).toEqual([[`Storage refused the stored ${META}`, rule]])
  })

  it.each([
    ['not JSON', '{nope'],
    ['not an object', '[1]'],
    ['a field of the wrong shape', JSON.stringify({ revs: {}, pending: 'x', fresh: [] })],
    ['a version that is not a number', JSON.stringify({ version: null, revs: {} })],
    ['a version held as text', JSON.stringify({ version: '2', revs: {} })],
  ])('is kept aside before the start writes its own: %s', async (_, text) => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [META]: text })
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    expect(storage.data[`${META}:unreadable:${NOW}`]).toBe(text)
    expect(JSON.parse(storage.data[META]).revs).toEqual({ [EXERCISES]: 1 })
  })

  it('counts as never written when it is empty, so the start writes its own with no copy', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [META]: '' })
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    expect(JSON.parse(storage.data[META]).revs).toEqual({ [EXERCISES]: 1 })
    expect(Object.keys(storage.data).filter((key) => key.includes(':unreadable:'))).toEqual([])
  })

  it('is left as it is when a later build gave it a version, while changes still reach the server', async () => {
    const newer = JSON.stringify({ version: 2, revs: { [EXERCISES]: 1 }, pending: [], fresh: [], later: true })
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [EXERCISES]: '"a"', [META]: newer })
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(storage.data[META]).toBe(newer)
    expect(Object.keys(storage.data).filter((key) => key.includes(':unreadable:') || key.includes(':unsynced:'))).toEqual([])
  })

  it('stays in place while the storage has no room for its copy, and says the storage is full until there is', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = fullStorage({ [META]: '{nope' })
    storage.refuse = (key) => key.startsWith(`${META}:unreadable:`)
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    expect(storage.data[META]).toBe('{nope')
    expect(page.storageFull()).toBe(true)
    storage.refuse = () => false
    sync.storage.setItem(EXERCISES, '"b"')
    expect(storage.data[`${META}:unreadable:${NOW}`]).toBe('{nope')
    expect(JSON.parse(storage.data[META]).pending).toEqual([EXERCISES])
    expect(page.storageFull()).toBe(false)
  })

  it('is written with no copy once another tab has replaced it, after the storage had no room for the copy', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = fullStorage({ [META]: '{nope' })
    storage.refuse = (key) => key.startsWith(`${META}:unreadable:`)
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    storage.refuse = () => false
    storage.data[META] = JSON.stringify({ revs: { [EXERCISES]: 1 }, pending: [], fresh: [] })
    sync.storage.setItem(EXERCISES, '"b"')
    expect(JSON.parse(storage.data[META]).pending).toEqual([EXERCISES])
    expect(Object.keys(storage.data).filter((key) => key.includes(':unreadable:'))).toEqual([])
    expect(page.storageFull()).toBe(false)
  })

  it('is never written once a later read of it throws, while changes still reach the server', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = failingStorage({ [META]: '{nope' })
    storage.refuse = (key) => key.startsWith(`${META}:unreadable:`)
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    const error = storage.failRead(META, 'always')
    storage.refuse = () => false
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    sync.storage.setItem(EXERCISES, '"c"')
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"c"', rev: 3 })
    expect(storage.data[META]).toBe('{nope')
    expect(logged.mock.calls).toEqual([[`Reading ${META} failed, so this page leaves it as it is`, error]])
  })

  it('is never written in a page whose read of it threw', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = failingStorage({ [META]: 'kept' })
    const error = storage.failRead(META, 'always')
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(storage.data[META]).toBe('kept')
    expect(logged.mock.calls).toEqual([[`Reading ${META} failed, so this page leaves it as it is`, error]])
  })
})

describe('sync bookkeeping this build writes', () => {
  it('carries its version, so a newer build that adds a key is not taken for this one', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({})
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    expect(JSON.parse(storage.data[META])).toEqual({ version: 1, revs: { [EXERCISES]: 1 }, pending: [] })
  })

  it('still reads a record an earlier build wrote with no version, and keeps its pending changes', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [EXERCISES]: '"b"', [META]: JSON.stringify({ revs: { [EXERCISES]: 1 }, pending: [EXERCISES] }) })
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(JSON.parse(storage.data[META])).toEqual({ version: 1, revs: { [EXERCISES]: 2 }, pending: [] })
    expect(Object.keys(storage.data).filter((key) => key.includes(':unreadable:') || key.includes(':unsynced:'))).toEqual([])
  })
})

describe('a synced-text record this build cannot read', () => {
  it.each([
    ['not JSON', '{nope'],
    ['an older version', JSON.stringify({ version: 0, stores: {} })],
    ['no version', JSON.stringify({ stores: {} })],
  ])('is kept aside before the start writes its own: %s', async (_, text) => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [SYNCED]: text })
    await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    expect(storage.data[`${SYNCED}:unreadable:${NOW}`]).toBe(text)
    expect(JSON.parse(storage.data[SYNCED]).stores).toHaveProperty([EXERCISES, 'rev'], 1)
  })

  it('is left as it is when a later build wrote it at a newer version', async () => {
    const newer = JSON.stringify({ version: 2, stores: { [EXERCISES]: { rev: 1, hash: 'later', more: true } } })
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [EXERCISES]: '"a"', [SYNCED]: newer })
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS })
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(storage.data[SYNCED]).toBe(newer)
    expect(Object.keys(storage.data).filter((key) => key.includes(':unreadable:'))).toEqual([])
  })
})

describe('a device record whose parser throws', () => {
  it('lets the throw out and leaves the stored text where it is, without a copy', () => {
    const storage = memoryStorage({ [META]: '{"version":1}' })
    const bug = new TypeError('parser bug')
    const parse = () => {
      throw bug
    }
    expect(() => openDeviceRecord(page, storage, META, parse, JSON.stringify)).toThrow(bug)
    expect(storage.data).toEqual({ [META]: '{"version":1}' })
  })
})

describe('a device record read that throws something other than the browser refusing', () => {
  const bugOn = (storage: Pick<Storage, 'getItem'>, address: string) => {
    const read = storage.getItem.bind(storage)
    const bug = new TypeError('bug')
    storage.getItem = (key: string) => {
      if (key === address) throw bug
      return read(key)
    }
    return bug
  }

  it('reaches the caller of the start instead of leaving the record as it is', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [META]: 'kept' })
    const bug = bugOn(storage, META)
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await expect(startSync({ storage, warning: page, server, ...SYNC_TIMINGS })).rejects.toBe(bug)
    expect(logged).not.toHaveBeenCalled()
  })

  it('reaches the caller of a save when the later read of the record throws it', async () => {
    const server = memoryStoreServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = fullStorage({ [META]: '{nope' })
    storage.refuse = (key) => key.startsWith(`${META}:unreadable:`)
    const sync = await startSync({ storage, warning: page, server, ...SYNC_TIMINGS, debounceMs: 60_000 })
    storage.refuse = () => false
    const bug = bugOn(storage, META)
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => sync.storage.setItem(EXERCISES, '"b"')).toThrow(bug)
    expect(storage.data[META]).toBe('{nope')
    expect(logged).not.toHaveBeenCalled()
  })
})
