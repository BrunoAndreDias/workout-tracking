import { describe, expect, it, vi } from 'vitest'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { fullStorage } from '../testing.ts'
import { preserveCopy, saveItem } from '../storageText.ts'
import { createStorageWarning } from '../warning.ts'

describe('preserveCopy', () => {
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

  it('lets a throw that is not the browser refusing reach the caller, instead of reporting a full storage', () => {
    const storage = fullStorage({ store: 'text' })
    storage.key = () => {
      throw new TypeError('bug')
    }
    expect(() => preserveCopy(storage, 'store', 'text', 'migrated')).toThrow('bug')
  })

  it('keeps the copy and logs once when the browser refuses to prune old copies', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = fullStorage({ store: 'text', 'store:migrated:2026-01-01T00:00:00.000Z': 'old', 'store:migrated:2026-01-02T00:00:00.000Z': 'older' })
    storage.removeItem = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    expect(preserveCopy(storage, 'store', 'text', 'migrated')).toBe(true)
    expect(Object.values(storage.data)).toContain('text')
    expect(Object.keys(storage.data)).toHaveLength(4)
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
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
      const storage = memoryStorage({})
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
    const warning = createStorageWarning()
    const storage = fullStorage({})
    storage.refuse = () => true
    expect(saveItem(warning, storage, DEVICE_ADDRESS.theme, 'dark', DEVICE_ADDRESS.theme)).toBe(false)
    expect(warning.storageFull()).toBe(true)
    storage.refuse = () => false
    expect(saveItem(warning, storage, DEVICE_ADDRESS.theme, 'dark', DEVICE_ADDRESS.theme)).toBe(true)
    expect(warning.storageFull()).toBe(false)
    expect(storage.data).toEqual({ [DEVICE_ADDRESS.theme]: 'dark' })
  })

  it('reports a save without a storage as failed until a later write of that key succeeds', () => {
    const warning = createStorageWarning()
    expect(warning.storageFull()).toBe(false)
    expect(saveItem(warning, null, DEVICE_ADDRESS.theme, 'dark', DEVICE_ADDRESS.theme)).toBe(false)
    expect(warning.storageFull()).toBe(true)
    expect(saveItem(warning, memoryStorage({}), DEVICE_ADDRESS.theme, 'dark', DEVICE_ADDRESS.theme)).toBe(true)
    expect(warning.storageFull()).toBe(false)
  })
})
