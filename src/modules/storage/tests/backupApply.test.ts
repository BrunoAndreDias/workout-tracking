import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { SUPINO } from '../../../domain/workoutFixtures.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { failingStorage, fullStorage, saveStore } from '../testing.ts'
import type { AppData } from '../session.ts'
import { openOn } from './pages.ts'
import { EMPTY, filled, SUPINO_EXERCISE, workout } from './backupFixtures.ts'

describe('applying a Backup is all or nothing', () => {
  const FAILED = { ok: false, error: 'Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.' }
  const before = () => {
    const storage = filled()
    delete storage.data[STORE_ADDRESS.settings]
    return { ...storage.data }
  }
  const incoming = (): AppData => ({ ...EMPTY, exercises: [SUPINO_EXERCISE] })

  it('replace says the data could not be read, not that the storage is full, when a read just before a save is refused', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const initial = before()
    const storage = failingStorage(initial)
    const page = openOn(storage)
    storage.failRead(STORE_ADDRESS.exercises, { nth: 2 })
    expect(page.restore(incoming(), 'replace')).toEqual({ ok: false, error: 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.' })
    expect(page.unreadStores()).toEqual([STORE_ADDRESS.exercises])
    expect(page.storageFull()).toBe(false)
    expect(logged).toHaveBeenCalledTimes(1)
    for (const k of Object.keys(storage.data).filter((k) => k.includes(':replaced:'))) delete storage.data[k]
    expect(storage.data).toEqual(initial)
    logged.mockRestore()
  })

  it('replace restores every key when a write throws, and keeps the copies of the old text', () => {
    const initial = before()
    const storage = fullStorage(initial)
    const page = openOn(storage)
    let refused = false
    storage.refuse = (key) => key === STORE_ADDRESS.workoutSessions && !refused && (refused = true)
    expect(page.restore(incoming(), 'replace')).toEqual(FAILED)
    const copies = Object.keys(storage.data).filter((k) => k.includes(':replaced:'))
    expect(copies.map((k) => storage.data[k])).toEqual(Object.values(initial))
    for (const k of copies) delete storage.data[k]
    expect(storage.data).toEqual(initial)
  })

  it('merge restores every key when the last write throws', () => {
    const initial = before()
    const storage = fullStorage(initial)
    let writes = 0
    storage.refuse = () => ++writes === 4
    const page = openOn(storage)
    expect(page.restore(incoming(), 'merge')).toEqual(FAILED)
    expect(storage.data).toEqual(initial)
    expect(storage.data[STORE_ADDRESS.settings]).toBeUndefined()
  })

  it('puts every key back and rethrows when saving a store partway through throws in the app\'s own code', () => {
    const initial = before()
    const storage = fullStorage(initial)
    const page = openOn(storage)
    const toJSON = () => {
      throw new TypeError('serialiser bug')
    }
    const broken: AppData = { ...incoming(), workoutSessions: [Object.assign(workout('ws-9', SUPINO), { toJSON })] }
    expect(() => page.restore(broken, 'merge')).toThrow('serialiser bug')
    expect(storage.data[STORE_ADDRESS.settings]).toBeUndefined()
    expect(storage.data).toEqual(initial)
  })

  it('keeps the storage-full signal on for a store whose restore the storage refuses', () => {
    const storage = fullStorage(before())
    const page = openOn(storage)
    let applyFailed = false
    storage.refuse = (key) => (key === STORE_ADDRESS.workoutSessions ? !applyFailed && (applyFailed = true) : key === STORE_ADDRESS.workoutPlans && applyFailed)
    expect(page.restore(incoming(), 'merge')).toEqual({ ok: false, error: 'Não foi possível guardar os dados e também não foi possível repor os anteriores. Exporta uma cópia antes de recarregar.' })
    expect(saveStore(page, 'workoutSessions', [])).toBe(true)
    expect(page.storageFull()).toBe(true)
  })

  it('puts back every other key and keeps the storage-full signal on when removing a store again is refused', () => {
    const initial = before()
    const storage = fullStorage(initial)
    const page = openOn(storage)
    let refused = false
    storage.refuse = (key) => key === STORE_ADDRESS.workoutSessions && !refused && (refused = true)
    storage.removeItem = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    expect(page.restore(incoming(), 'merge').ok).toBe(false)
    expect({ ...storage.data, [STORE_ADDRESS.settings]: undefined }).toEqual({ ...initial, [STORE_ADDRESS.settings]: undefined })
    expect(page.storageFull()).toBe(true)
  })

  it('reports success and writes every store when nothing throws', () => {
    const storage = fullStorage(before())
    const page = openOn(storage)
    expect(page.restore(incoming(), 'replace')).toEqual({ ok: true })
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [] })
    expect(STORE_ADDRESS.settings in storage.data).toBe(true)
  })
})
