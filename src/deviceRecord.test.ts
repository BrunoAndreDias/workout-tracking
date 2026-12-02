import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fullStorage, memoryStorage } from './domain/memoryStorage.ts'
import { openDeviceRecord } from './deviceRecord.ts'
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
const SYNCED = 'workout-tracking:synced-text'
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
    ['not JSON', '{nope'],
    ['not an object', '[1]'],
    ['a field of the wrong shape', JSON.stringify({ revs: {}, pending: 'x', fresh: [] })],
    ['a version that is not a number', JSON.stringify({ version: null, revs: {} })],
    ['a version held as text', JSON.stringify({ version: '2', revs: {} })],
  ])('is kept aside before the start writes its own: %s', async (_, text) => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [META]: text })
    await startSync({ storage, health: page, fetch: server.fetch })
    expect(storage.data[`${META}:unreadable:${NOW}`]).toBe(text)
    expect(JSON.parse(storage.data[META]).revs).toEqual({ [EXERCISES]: 1 })
  })

  it('counts as never written when it is empty, so the start writes its own with no copy', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [META]: '' })
    await startSync({ storage, health: page, fetch: server.fetch })
    expect(JSON.parse(storage.data[META]).revs).toEqual({ [EXERCISES]: 1 })
    expect(Object.keys(storage.data).filter((key) => key.includes(':unreadable:'))).toEqual([])
  })

  it('is left as it is when a later build gave it a version, while changes still reach the server', async () => {
    const newer = JSON.stringify({ version: 2, revs: { [EXERCISES]: 1 }, pending: [], fresh: [], later: true })
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [EXERCISES]: '"a"', [META]: newer })
    const sync = await startSync({ storage, health: page, fetch: server.fetch })
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(storage.data[META]).toBe(newer)
    expect(Object.keys(storage.data).filter((key) => key.includes(':unreadable:') || key.includes(':unsynced:'))).toEqual([])
  })

  it('stays in place while the storage has no room for its copy, and says the storage is full until there is', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = fullStorage({ [META]: '{nope' })
    storage.refuse = (key) => key.startsWith(`${META}:unreadable:`)
    const sync = await startSync({ storage, health: page, fetch: server.fetch, debounceMs: 60_000 })
    expect(storage.data[META]).toBe('{nope')
    expect(page.storageFull()).toBe(true)
    storage.refuse = () => false
    sync.storage.setItem(EXERCISES, '"b"')
    expect(storage.data[`${META}:unreadable:${NOW}`]).toBe('{nope')
    expect(JSON.parse(storage.data[META]).pending).toEqual([EXERCISES])
    expect(page.storageFull()).toBe(false)
  })

  it('is written with no copy once another tab has replaced it, after the storage had no room for the copy', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = fullStorage({ [META]: '{nope' })
    storage.refuse = (key) => key.startsWith(`${META}:unreadable:`)
    const sync = await startSync({ storage, health: page, fetch: server.fetch, debounceMs: 60_000 })
    storage.refuse = () => false
    storage.data[META] = JSON.stringify({ revs: { [EXERCISES]: 1 }, pending: [], fresh: [] })
    sync.storage.setItem(EXERCISES, '"b"')
    expect(JSON.parse(storage.data[META]).pending).toEqual([EXERCISES])
    expect(Object.keys(storage.data).filter((key) => key.includes(':unreadable:'))).toEqual([])
    expect(page.storageFull()).toBe(false)
  })

  it('is never written once a later read of it throws, while changes still reach the server', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = fullStorage({ [META]: '{nope' })
    storage.refuse = (key) => key.startsWith(`${META}:unreadable:`)
    const sync = await startSync({ storage, health: page, fetch: server.fetch, debounceMs: 60_000 })
    const read = storage.getItem
    storage.getItem = (key) => {
      if (key === META) throw new DOMException('denied', 'SecurityError')
      return read(key)
    }
    storage.refuse = () => false
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(storage.data[META]).toBe('{nope')
  })

  it('is never written in a page whose read of it threw', async () => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [META]: 'kept' })
    const read = storage.getItem
    storage.getItem = (key) => {
      if (key === META) throw new DOMException('denied', 'SecurityError')
      return read(key)
    }
    const sync = await startSync({ storage, health: page, fetch: server.fetch })
    sync.storage.setItem(EXERCISES, '"b"')
    await sync.flush()
    expect(server.stores.get(EXERCISES)).toEqual({ doc: '"b"', rev: 2 })
    expect(storage.data[META]).toBe('kept')
  })
})

describe('a synced-text record this build cannot read', () => {
  it.each([
    ['not JSON', '{nope'],
    ['an older version', JSON.stringify({ version: 0, stores: {} })],
    ['no version', JSON.stringify({ stores: {} })],
  ])('is kept aside before the start writes its own: %s', async (_, text) => {
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [SYNCED]: text })
    await startSync({ storage, health: page, fetch: server.fetch })
    expect(storage.data[`${SYNCED}:unreadable:${NOW}`]).toBe(text)
    expect(JSON.parse(storage.data[SYNCED]).stores).toHaveProperty([EXERCISES, 'rev'], 1)
  })

  it('is left as it is when a later build wrote it at a newer version', async () => {
    const newer = JSON.stringify({ version: 2, stores: { [EXERCISES]: { rev: 1, hash: 'later', more: true } } })
    const server = fakeServer({ [EXERCISES]: { doc: '"a"', rev: 1 } })
    const storage = memoryStorage({ [EXERCISES]: '"a"', [SYNCED]: newer })
    const sync = await startSync({ storage, health: page, fetch: server.fetch })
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
