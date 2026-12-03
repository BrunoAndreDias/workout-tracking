import { beforeEach, describe, expect, it } from 'vitest'
import { fullStorage } from '../memoryStorage.ts'
import { createStorageSession, STORES, writeAll } from '../session.ts'
import type { AppData, StorageSession } from '../session.ts'
import { EMPTY, filled, merged, quotaStorage, SUPINO_EXERCISE } from './backupFixtures.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

describe('applying a Backup is all or nothing', () => {
  const FAILED = { ok: false, error: 'Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.' }
  const before = () => {
    const storage = filled(page)
    delete storage.data[STORES.exercises.key]
    return { ...storage.data }
  }
  const incoming = (): AppData => ({ ...EMPTY, exercises: [SUPINO_EXERCISE] })

  it('replace restores every key when a write throws, and keeps the copies of the old text', () => {
    const initial = before()
    const storage = fullStorage(initial)
    let refused = false
    storage.refuse = (key) => key === STORES.workoutSessions.key && !refused && (refused = true)
    expect(writeAll(page, incoming(), storage, 'replace')).toEqual(FAILED)
    const copies = Object.keys(storage.data).filter((k) => k.includes(':replaced:'))
    expect(copies.map((k) => storage.data[k])).toEqual(Object.values(initial))
    for (const k of copies) delete storage.data[k]
    expect(storage.data).toEqual(initial)
  })

  it('merge restores every key when the last write throws', () => {
    const initial = before()
    const storage = quotaStorage(initial, 4)
    expect(writeAll(page, merged(page.loadAll(storage), incoming()), storage, 'merge')).toEqual(FAILED)
    expect(storage.data).toEqual(initial)
    expect(storage.data[STORES.exercises.key]).toBeUndefined()
  })

  it('restores every key and rethrows when saving a store throws in the app\'s own code', () => {
    const initial = before()
    const storage = quotaStorage(initial, 99)
    const toJSON = () => {
      throw new TypeError('serialiser bug')
    }
    const { equipment } = page.loadAll(filled(page))
    const broken: AppData = { ...incoming(), equipment: { ...equipment, gyms: equipment.gyms.map((gym) => Object.assign({ ...gym }, { toJSON })) } }
    expect(() => writeAll(page, broken, storage, 'merge')).toThrow('serialiser bug')
    expect(storage.data).toEqual(initial)
  })

  it('keeps the storage-full signal on for a store whose restore the storage refuses', () => {
    const storage = fullStorage(before())
    let applyFailed = false
    storage.refuse = (key) => (key === STORES.workoutSessions.key ? !applyFailed && (applyFailed = true) : key === STORES.workoutPlans.key && applyFailed)
    expect(writeAll(page, incoming(), storage, 'merge')).toEqual({ ok: false, error: 'Não foi possível guardar os dados e também não foi possível repor os anteriores. Exporta uma cópia antes de recarregar.' })
    expect(page.saveStore(STORES.workoutSessions, [], storage)).toBe(true)
    expect(page.storageFull()).toBe(true)
  })

  it('puts back every other key and keeps the storage-full signal on when removing a store again is refused', () => {
    const initial = before()
    const storage = fullStorage(initial)
    let refused = false
    storage.refuse = (key) => key === STORES.workoutSessions.key && !refused && (refused = true)
    storage.removeItem = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    expect(writeAll(page, incoming(), storage, 'merge').ok).toBe(false)
    expect({ ...storage.data, [STORES.exercises.key]: undefined }).toEqual({ ...initial, [STORES.exercises.key]: undefined })
    expect(page.storageFull()).toBe(true)
  })

  it('reports success and writes every store when nothing throws', () => {
    const storage = quotaStorage(before(), 99)
    expect(writeAll(page, incoming(), storage, 'replace')).toEqual({ ok: true })
    expect(JSON.parse(storage.data[STORES.workoutSessions.key])).toEqual({ version: 4, sessions: [] })
    expect(STORES.exercises.key in storage.data).toBe(true)
  })
})
