import { beforeEach, describe, expect, it } from 'vitest'
import { fullStorage } from './memoryStorage.ts'
import { STORES } from './stores.ts'
import type { ExerciseId, IsoDate, WorkoutSessionId } from './types.ts'
import type { WorkoutSession } from './workouts.ts'
import { createStorageSession } from './storageSession.ts'
import type { StorageSession } from './storageSession.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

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
    const loaded = page.loadStore(STORES.workoutSessions, storage)
    expect(page.storageFull()).toBe(false)
    expect(page.saveStore(STORES.workoutSessions, loaded, storage)).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(page.saveStore(STORES.workoutSessions, [...loaded, logged], storage)).toBe(false)
    expect(storage.data).toEqual({ [KEY]: original })
  })

  it('is kept aside and then replaced by the first save after the storage has room', () => {
    const storage = refusingCopies()
    const loaded = page.loadStore(STORES.workoutSessions, storage)
    page.saveStore(STORES.workoutSessions, loaded, storage)
    storage.refuse = () => false
    expect(page.saveStore(STORES.workoutSessions, [...loaded, logged], storage)).toBe(true)
    expect(page.storageFull()).toBe(false)
    expect(copies(storage.data, reason).map((k) => storage.data[k])).toEqual([original])
    expect(JSON.parse(storage.data[KEY]).sessions.map((s: { id: string }) => s.id)).toContain('s2')
  })

  it('is kept aside when the browser starts full and then starts again with room', () => {
    const storage = refusingCopies()
    page.saveStore(STORES.workoutSessions, page.loadStore(STORES.workoutSessions, storage), storage)
    expect(storage.data[KEY]).toBe(original)
    storage.refuse = () => false
    const again = page.loadStore(STORES.workoutSessions, storage)
    expect(page.saveStore(STORES.workoutSessions, [...again, logged], storage)).toBe(true)
    expect(copies(storage.data, reason).map((k) => storage.data[k])).toEqual([original])
  })
})

describe('a store whose uncopied original another write replaced', () => {
  it('is saved again, since the original is no longer there to lose', () => {
    const storage = fullStorage({ [KEY]: SESSIONS_V1 })
    storage.refuse = (key) => key.startsWith(`${KEY}:`)
    const loaded = page.loadStore(STORES.workoutSessions, storage)
    storage.data[KEY] = JSON.stringify({ version: 4, sessions: [] })
    expect(page.saveStore(STORES.workoutSessions, [...loaded, logged], storage)).toBe(true)
  })
})
