import { describe, expect, it, vi } from 'vitest'
import { fullStorage, memoryStorage } from './memoryStorage.ts'
import { STORE_KEY } from './storeKeys.ts'
import type { ExerciseId, IsoDate, WorkoutSessionId } from './types.ts'
import type { WorkoutSession } from './workouts.ts'

const KEY = STORE_KEY.exercises
const SAVED = JSON.stringify({ version: 1, exercises: [{ id: 'x1', name: 'Supino' }] })
const squat = { id: 'x2' as ExerciseId, name: 'Agachamento' }
const logged: WorkoutSession = { id: 's2' as WorkoutSessionId, date: '2026-10-06' as IsoDate, workoutDayId: null, exercises: [{ exerciseId: 'x1' as ExerciseId, sets: [{ done: true, reps: 8, kg: 40, rir: null }] }] }

async function newPage() {
  vi.resetModules()
  const [stores, health, persistence, backup] = await Promise.all([import('./stores.ts'), import('./storageHealth.ts'), import('./persistence.ts'), import('./backup.ts')])
  return { ...stores, ...health, ...persistence, ...backup }
}

function failingReads(initial: Record<string, string>, failing: string) {
  const storage = memoryStorage(initial)
  const read = storage.getItem
  const faults = { storage, reads: Infinity }
  storage.getItem = (key) => {
    if (key === failing && faults.reads > 0) {
      faults.reads--
      throw new DOMException('denied', 'SecurityError')
    }
    return read(key)
  }
  return faults
}

const names = (text: string | undefined): string[] => JSON.parse(text ?? 'null').exercises.map((e: { name: string }) => e.name)

describe('a store whose read throws', () => {
  it('loads as empty, says it could not be read, and is never written over by that page, even after a later read works', async () => {
    const { loadStore, saveStore, storageFull, storageUnreadable, STORES } = await newPage()
    const faults = failingReads({ [KEY]: SAVED }, KEY)
    faults.reads = 1
    expect(loadStore(STORES.exercises, faults.storage)).toEqual([])
    expect(storageUnreadable()).toBe(true)
    expect(loadStore(STORES.exercises, faults.storage)).toEqual([{ id: 'x1', name: 'Supino' }])
    expect(saveStore(STORES.exercises, [], faults.storage)).toBe(false)
    expect(saveStore(STORES.exercises, [squat], faults.storage)).toBe(false)
    expect(faults.storage.data).toEqual({ [KEY]: SAVED })
    expect(storageUnreadable()).toBe(true)
    expect(storageFull()).toBe(false)
  })

  it('keeps the data when a browser starts once without reading it and then starts again with a read that works', async () => {
    const faults = failingReads({ [KEY]: SAVED }, KEY)
    faults.reads = 1
    const first = await newPage()
    const loaded = first.loadAll(faults.storage)
    for (const name of first.STORE_NAMES) first.saveStore(first.storeDef(name), loaded[name], faults.storage)
    expect(names(faults.storage.data[KEY])).toEqual(['Supino'])
    const second = await newPage()
    const again = second.loadAll(faults.storage)
    expect(second.storageUnreadable()).toBe(false)
    expect(second.saveStore(second.STORES.exercises, [...again.exercises, squat], faults.storage)).toBe(true)
    expect(names(faults.storage.data[KEY])).toEqual(['Supino', 'Agachamento'])
  })

  it('is listed as left out of an export, while the stores it can read are exported', async () => {
    const { exportBackup, STORES } = await newPage()
    const { storage } = failingReads({ [KEY]: SAVED, [STORES.workoutSessions.key]: JSON.stringify({ version: STORES.workoutSessions.version, sessions: [] }) }, KEY)
    const { file, skipped } = exportBackup(storage)
    expect(skipped).toEqual(['exercises'])
    expect(Object.keys(file.stores)).toEqual(['workoutSessions'])
  })
})

describe('a store whose uncopied original a later read could not reach', () => {
  it('stays in place at the next save', async () => {
    const { loadStore, saveStore, STORES } = await newPage()
    const sessionsV1 = JSON.stringify({ version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] })
    const storage = fullStorage({ [STORES.workoutSessions.key]: sessionsV1 })
    storage.refuse = (key) => key.startsWith(`${STORES.workoutSessions.key}:`)
    const loaded = loadStore(STORES.workoutSessions, storage)
    const read = storage.getItem
    storage.getItem = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
    loadStore(STORES.workoutSessions, storage)
    storage.getItem = read
    expect(saveStore(STORES.workoutSessions, [...loaded, logged], storage)).toBe(false)
    expect(storage.data).toEqual({ [STORES.workoutSessions.key]: sessionsV1 })
  })
})

describe('no storage at all', () => {
  it('reads as unreadable and reports every save as not kept', async () => {
    const { loadStore, saveItem, saveStore, storageFull, storageUnreadable, STORES } = await newPage()
    expect(loadStore(STORES.equipment, null)).toEqual(STORES.equipment.fresh())
    expect(storageUnreadable()).toBe(true)
    expect(saveStore(STORES.equipment, STORES.equipment.fresh(), null)).toBe(false)
    expect(storageFull()).toBe(true)
    expect(saveItem(null, 'workout-tracking:theme', 'dark')).toBe(false)
  })
})
