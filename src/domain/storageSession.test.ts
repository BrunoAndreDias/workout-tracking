import { describe, expect, it } from 'vitest'
import { fullStorage, memoryStorage } from './memoryStorage.ts'
import { createStorageSession } from './storageSession.ts'
import { STORES } from './stores.ts'
import { STORE_ADDRESS } from '../modules/storage/addresses.ts'
import { ids } from './workoutFixtures.ts'

const KEY = STORE_ADDRESS.exercises
const SAVED = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'
const row = [{ id: ids.exercise('x2'), name: 'Remada' }]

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

  it('clears the storage-full signal when a store goes back to the text it was read with', () => {
    const storage = fullStorage({ [KEY]: SAVED })
    const page = createStorageSession()
    const read = page.loadStore(STORES.exercises, storage)
    storage.refuse = () => true
    expect(page.saveStore(STORES.exercises, row, storage)).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(page.saveStore(STORES.exercises, read, storage)).toBe(true)
    expect(page.storageFull()).toBe(false)
    expect(storage.data).toEqual({ [KEY]: SAVED })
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
