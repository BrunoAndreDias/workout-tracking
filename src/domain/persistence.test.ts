import { describe, expect, it, vi } from 'vitest'
import { fullStorage, memoryStorage } from './memoryStorage.ts'
import { preserveCopy, removeItem, saveItem } from './persistence.ts'
import { createStorageSession } from './storageSession.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../modules/storage/addresses.ts'

describe('preserveCopy', () => {
  it('copies the same text again on a storage without key and length, which cannot find the copy it made', () => {
    const full = memoryStorage()
    const { data, getItem, setItem } = memoryStorage()
    for (const storage of [full, { getItem, setItem }]) {
      expect(preserveCopy(storage, 'store', 'text', 'migrated')).toBe(true)
      expect(preserveCopy(storage, 'store', 'text', 'migrated')).toBe(true)
    }
    expect(Object.keys(full.data)).toHaveLength(1)
    expect(Object.values(data)).toEqual(['text', 'text'])
  })

  it('says false when the storage refuses the copy, and true for a copy it already holds', () => {
    const storage = fullStorage({ store: 'text' })
    storage.refuse = () => true
    expect(preserveCopy(storage, 'store', 'text', 'migrated')).toBe(false)
    expect(storage.data).toEqual({ store: 'text' })
    storage.refuse = () => false
    preserveCopy(storage, 'store', 'text', 'migrated')
    storage.refuse = () => true
    expect(preserveCopy(storage, 'store', 'text', 'migrated')).toBe(true)
  })
})

describe('copies kept aside', () => {
  const copies = (storage: { data: Record<string, string> }, prefix: string) =>
    Object.entries(storage.data)
      .filter(([key]) => key.startsWith(prefix))
      .map(([, text]) => text)
      .sort()

  it('keeps only the two newest per key and reason', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const storage = memoryStorage({ 'other:replaced:2026-01-01T00:00:00.000Z': 'other' })
      for (const [i, text] of ['a', 'b', 'c', 'd'].entries()) {
        vi.setSystemTime(new Date(Date.UTC(2026, 9, 6, 8, 0, i)))
        expect(preserveCopy(storage, 'store', text, 'replaced')).toBe(true)
        expect(preserveCopy(storage, 'store', `${text}2`, 'migrated')).toBe(true)
      }
      expect(copies(storage, 'store:replaced:')).toEqual(['c', 'd'])
      expect(copies(storage, 'store:migrated:')).toEqual(['c2', 'd2'])
      expect(copies(storage, 'other:replaced:')).toEqual(['other'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('orders copies made in the same millisecond by their number', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2026-10-06T08:00:00.000Z'))
      const storage = memoryStorage()
      for (let n = 1; n <= 11; n++) preserveCopy(storage, 'store', `t${n}`, 'unreadable')
      expect(copies(storage, 'store:unreadable:')).toEqual(['t10', 't11'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('makes room in a full storage by dropping older copies, then keeps the new one', () => {
    const storage = fullStorage({ 'store:replaced:2026-01-01T00:00:00.000Z': 'old', 'store:replaced:2026-01-02T00:00:00.000Z': 'older but newer', 'store:replaced:2026-01-03T00:00:00.000Z': 'newest' })
    storage.refuse = () => Object.keys(storage.data).length >= 3
    expect(preserveCopy(storage, 'store', 'now', 'replaced')).toBe(true)
    expect(copies(storage, 'store:replaced:')).toEqual(['newest', 'now'])
  })

  it('never drops a key outside the app that happens to name a reason', () => {
    const foreign = { 'other-app:replaced:2020-01-01': 'a', 'other-app:replaced:2020-01-02': 'b', 'other-app:replaced:2020-01-03': 'c' }
    const storage = memoryStorage(foreign)
    expect(preserveCopy(storage, STORE_ADDRESS.exercises, 'now', 'replaced')).toBe(true)
    expect(Object.keys(storage.data)).toEqual(expect.arrayContaining(Object.keys(foreign)))
  })

  it('keeps the copy it wrote when dropping older ones fails', () => {
    const storage = memoryStorage({ 'store:replaced:2020-01-01T00:00:00.000Z': 'a', 'store:replaced:2020-01-02T00:00:00.000Z': 'b' })
    storage.removeItem = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    expect(preserveCopy(storage, 'store', 'now', 'replaced')).toBe(true)
    expect(copies(storage, 'store:replaced:')).toEqual(['a', 'b', 'now'])
  })

  it('says false when the storage has no room even after dropping older copies', () => {
    const initial = { 'store:replaced:2026-01-01T00:00:00.000Z': 'old', 'store:replaced:2026-01-02T00:00:00.000Z': 'newer' }
    const storage = fullStorage(initial)
    storage.refuse = () => true
    expect(preserveCopy(storage, 'store', 'now', 'replaced')).toBe(false)
    expect(copies(storage, 'store:replaced:')).toEqual(['newer'])
  })
})

describe('saveItem', () => {
  it('reports a refused write as storage full until a later write of that key succeeds', () => {
    const page = createStorageSession()
    const storage = fullStorage()
    storage.refuse = () => true
    expect(saveItem(page, storage, DEVICE_ADDRESS.theme, 'dark')).toBe(false)
    expect(page.storageFull()).toBe(true)
    storage.refuse = () => false
    expect(saveItem(page, storage, DEVICE_ADDRESS.theme, 'dark')).toBe(true)
    expect(page.storageFull()).toBe(false)
    expect(storage.data).toEqual({ [DEVICE_ADDRESS.theme]: 'dark' })
  })

  it('reports a save without a storage as failed until a later write of that key succeeds', () => {
    const page = createStorageSession()
    expect(page.storageFull()).toBe(false)
    expect(saveItem(page, null, DEVICE_ADDRESS.theme, 'dark')).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(saveItem(page, memoryStorage(), DEVICE_ADDRESS.theme, 'dark')).toBe(true)
    expect(page.storageFull()).toBe(false)
  })
})

describe('removeItem', () => {
  it('reports a refused removal as storage full until a later write of that key succeeds', () => {
    const page = createStorageSession()
    const storage = memoryStorage({ 'workout-tracking:theme': 'dark' })
    const remove = storage.removeItem
    storage.removeItem = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    expect(removeItem(page, storage, 'workout-tracking:theme')).toBe(false)
    expect(page.storageFull()).toBe(true)
    storage.removeItem = remove
    expect(removeItem(page, storage, 'workout-tracking:theme')).toBe(true)
    expect(page.storageFull()).toBe(false)
    expect(storage.data).toEqual({})
  })
})
