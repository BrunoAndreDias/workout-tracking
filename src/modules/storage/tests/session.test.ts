import { describe, expect, it, vi } from 'vitest'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { failingStorage, fullStorage, saveStore } from '../testing.ts'
import { createStorageSession } from '../session.ts'
import { createStorageWarning } from '../warning.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../addresses.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { openOn } from './pages.ts'

const ADDRESS = STORE_ADDRESS.exercises
const SAVED = `{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[{"id":"x1","name":"Supino"}]}`
const row = [{ id: ids.exercise('x2'), name: 'Remada' }]

describe('a storage session', () => {
  it('starts with nothing unsaved and nothing unread', () => {
    const page = openOn(memoryStorage({}))
    expect(page.storageFull()).toBe(false)
    expect(page.unreadStores()).toEqual([])
  })

  it('keeps a failed save to itself, so the next page starts with the storage not full', () => {
    const storage = fullStorage({})
    storage.refuse = () => true
    const page = openOn(storage)
    expect(saveStore(page, 'exercises', row)).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(openOn(storage).storageFull()).toBe(false)
  })

  it('clears the storage-full signal when a store goes back to the text it was read with', () => {
    const storage = fullStorage({ [ADDRESS]: SAVED })
    const page = openOn(storage)
    const read = page.loadAll().exercises
    storage.refuse = () => true
    expect(saveStore(page, 'exercises', row)).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(saveStore(page, 'exercises', read)).toBe(true)
    expect(page.storageFull()).toBe(false)
    expect(storage.data).toEqual({ [ADDRESS]: SAVED })
  })

  it('keeps a failed read to itself, so the next page loads and saves that store', () => {
    const storage = failingStorage({ [ADDRESS]: SAVED })
    storage.failRead(ADDRESS, 'next')
    const page = openOn(storage)
    page.loadAll()
    expect(saveStore(page, 'exercises', row)).toBe(false)
    const next = openOn(storage)
    expect(next.loadAll().exercises).toEqual([{ id: 'x1', name: 'Supino' }])
    expect(next.unreadStores()).toEqual([])
    expect(saveStore(next, 'exercises', row)).toBe(true)
  })

  it('tells only its own listeners about a change', () => {
    const storage = fullStorage({})
    storage.refuse = () => true
    const page = openOn(storage)
    const other = openOn(storage)
    let pageChanges = 0
    let otherChanges = 0
    page.subscribe(() => pageChanges++)
    const unsubscribe = other.subscribe(() => otherChanges++)
    saveStore(page, 'exercises', row)
    expect([pageChanges, otherChanges]).toEqual([1, 0])
    unsubscribe()
  })

  it('shows what the sync reported to its warning before the session was made', () => {
    const warning = createStorageWarning()
    warning.reportSave(DEVICE_ADDRESS.sync, false)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    warning.reportUnread(ADDRESS, new Error('refused'))
    const page = createStorageSession(memoryStorage({}), warning)
    expect(page.storageFull()).toBe(true)
    expect(page.unreadStores()).toEqual([ADDRESS])
  })
})

describe('saving a device value through the session', () => {
  it('writes the text at that address in its own storage', () => {
    const storage = memoryStorage({})
    expect(openOn(storage).saveDeviceValue(DEVICE_ADDRESS.theme, 'dark')).toBe(true)
    expect(storage.data).toEqual({ [DEVICE_ADDRESS.theme]: 'dark' })
  })

  it('says the storage is full when the storage refuses it, until a later save of it works', () => {
    const storage = fullStorage({})
    storage.refuse = () => true
    const page = openOn(storage)
    expect(page.saveDeviceValue(DEVICE_ADDRESS.theme, 'floresta')).toBe(false)
    expect(page.storageFull()).toBe(true)
    storage.refuse = () => false
    expect(page.saveDeviceValue(DEVICE_ADDRESS.theme, 'floresta')).toBe(true)
    expect(page.storageFull()).toBe(false)
  })
})

describe('a Store label', () => {
  it('names each Store in Portuguese', () => {
    const page = openOn(memoryStorage({}))
    expect(Object.values(STORE_ADDRESS).map(page.storeLabel)).toEqual(['exercícios', 'planos de treino', 'treinos', 'material', 'definições'])
  })
})
