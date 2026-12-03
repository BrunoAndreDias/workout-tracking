import { describe, expect, it } from 'vitest'
import { fullStorage, memoryStorage } from './memoryStorage.ts'
import { createStorageSession } from './storageSession.ts'
import { STORES } from './stores.ts'
import type { ExerciseId } from './types.ts'
import { STORE_KEY } from './storeKeys.ts'

const KEY = STORE_KEY.exercises
const SAVED = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'
const row = [{ id: 'x2' as ExerciseId, name: 'Remada' }]

describe('a storage session', () => {
  it('starts with nothing unsaved and nothing unread', () => {
    const page = createStorageSession()
    expect(page.storageFull()).toBe(false)
    expect(page.unreadStores()).toEqual([])
  })

  it('keeps a failed save to itself, so the next page starts with the storage not full', () => {
    const storage = fullStorage()
    storage.refuse = () => true
    const page = createStorageSession()
    expect(page.saveStore(STORES.exercises, row, storage)).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(createStorageSession().storageFull()).toBe(false)
  })

  it('keeps a failed read to itself, so the next page loads and saves that store', () => {
    const storage = memoryStorage({ [KEY]: SAVED })
    const page = createStorageSession()
    page.loadAll(null)
    expect(page.saveStore(STORES.exercises, row, storage)).toBe(false)
    const next = createStorageSession()
    expect(next.loadStore(STORES.exercises, storage)).toEqual([{ id: 'x1', name: 'Supino' }])
    expect(next.unreadStores()).toEqual([])
    expect(next.saveStore(STORES.exercises, row, storage)).toBe(true)
  })

  it('tells only its own listeners about a change', () => {
    const storage = fullStorage()
    storage.refuse = () => true
    const page = createStorageSession()
    const other = createStorageSession()
    let pageChanges = 0
    let otherChanges = 0
    page.subscribe(() => pageChanges++)
    const unsubscribe = other.subscribe(() => otherChanges++)
    page.saveStore(STORES.exercises, row, storage)
    expect([pageChanges, otherChanges]).toEqual([1, 0])
    unsubscribe()
  })
})
