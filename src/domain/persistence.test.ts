import { describe, expect, it } from 'vitest'
import { fullStorage, memoryStorage } from './memoryStorage.ts'
import { preserveCopy, saveItem } from './persistence.ts'
import { createStorageSession } from './storageSession.ts'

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

describe('saveItem', () => {
  it('reports a refused write as storage full until a later write of that key succeeds', () => {
    const page = createStorageSession()
    const storage = fullStorage()
    storage.refuse = () => true
    expect(saveItem(page, storage, 'workout-tracking:theme', 'dark')).toBe(false)
    expect(page.storageFull()).toBe(true)
    storage.refuse = () => false
    expect(saveItem(page, storage, 'workout-tracking:theme', 'dark')).toBe(true)
    expect(page.storageFull()).toBe(false)
    expect(storage.data).toEqual({ 'workout-tracking:theme': 'dark' })
  })

  it('reports a save without a storage as failed until a later write of that key succeeds', () => {
    const page = createStorageSession()
    expect(page.storageFull()).toBe(false)
    expect(saveItem(page, null, 'workout-tracking:theme', 'dark')).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(saveItem(page, memoryStorage(), 'workout-tracking:theme', 'dark')).toBe(true)
    expect(page.storageFull()).toBe(false)
  })
})
