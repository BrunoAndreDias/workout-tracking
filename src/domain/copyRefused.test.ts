import { describe, expect, it } from 'vitest'
import { fullStorage } from './memoryStorage.ts'
import { storageFull } from './storageHealth.ts'
import { loadStore, saveStore, STORES } from './stores.ts'
import type { ExerciseId, IsoDate, WorkoutSessionId } from './types.ts'
import type { WorkoutSession } from './workouts.ts'

const KEY = STORES.workoutSessions.key
const SESSIONS_V1 = JSON.stringify({ version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] })
const SESSIONS_V99 = JSON.stringify({ version: 99, sessions: [{ id: 's1' }] })
const logged: WorkoutSession = { id: 's2' as WorkoutSessionId, date: '2026-10-06' as IsoDate, workoutDayId: null, exercises: [{ exerciseId: 'x1' as ExerciseId, sets: [{ done: true, reps: 8, kg: 40, rir: null }] }] }

const copies = (data: Record<string, string>, reason: string) => Object.keys(data).filter((k) => k.startsWith(`${KEY}:${reason}:`))

describe.each([
  ['migrated', SESSIONS_V1],
  ['unreadable', SESSIONS_V99],
])('a %s document whose copy the storage refuses', (reason, original) => {
  const refusingCopies = () => {
    const storage = fullStorage({ [KEY]: original })
    storage.refuse = (key) => key.startsWith(`${KEY}:`)
    return storage
  }

  it('stays in place, and every save of the store fails and says the storage is full', () => {
    const storage = refusingCopies()
    const loaded = loadStore(STORES.workoutSessions, storage)
    expect(storageFull()).toBe(false)
    expect(saveStore(STORES.workoutSessions, loaded, storage)).toBe(false)
    expect(storageFull()).toBe(true)
    expect(saveStore(STORES.workoutSessions, [...loaded, logged], storage)).toBe(false)
    expect(storage.data).toEqual({ [KEY]: original })
  })

  it('is kept aside and then replaced by the first save after the storage has room', () => {
    const storage = refusingCopies()
    const loaded = loadStore(STORES.workoutSessions, storage)
    saveStore(STORES.workoutSessions, loaded, storage)
    storage.refuse = () => false
    expect(saveStore(STORES.workoutSessions, [...loaded, logged], storage)).toBe(true)
    expect(storageFull()).toBe(false)
    expect(copies(storage.data, reason).map((k) => storage.data[k])).toEqual([original])
    expect(JSON.parse(storage.data[KEY]).sessions.map((s: { id: string }) => s.id)).toContain('s2')
  })

  it('is kept aside when the browser starts full and then starts again with room', () => {
    const storage = refusingCopies()
    saveStore(STORES.workoutSessions, loadStore(STORES.workoutSessions, storage), storage)
    expect(storage.data[KEY]).toBe(original)
    storage.refuse = () => false
    const again = loadStore(STORES.workoutSessions, storage)
    expect(saveStore(STORES.workoutSessions, [...again, logged], storage)).toBe(true)
    expect(copies(storage.data, reason).map((k) => storage.data[k])).toEqual([original])
  })
})

describe('a store whose uncopied original a later read could not reach', () => {
  it('stays in place at the next save', () => {
    const storage = fullStorage({ [KEY]: SESSIONS_V1 })
    storage.refuse = (key) => key.startsWith(`${KEY}:`)
    const loaded = loadStore(STORES.workoutSessions, storage)
    const read = storage.getItem
    storage.getItem = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
    loadStore(STORES.workoutSessions, storage)
    storage.getItem = read
    expect(saveStore(STORES.workoutSessions, [...loaded, logged], storage)).toBe(false)
    expect(storage.data).toEqual({ [KEY]: SESSIONS_V1 })
  })
})

describe('a store whose uncopied original another write replaced', () => {
  it('is saved again, since the original is no longer there to lose', () => {
    const storage = fullStorage({ [KEY]: SESSIONS_V1 })
    storage.refuse = (key) => key.startsWith(`${KEY}:`)
    const loaded = loadStore(STORES.workoutSessions, storage)
    storage.data[KEY] = JSON.stringify({ version: 4, sessions: [] })
    expect(saveStore(STORES.workoutSessions, [...loaded, logged], storage)).toBe(true)
  })
})
