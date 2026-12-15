import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { fullStorage, saveStore } from '../testing.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import { ids, date, newerVersion } from '../../../domain/workoutFixtures.ts'
import { storedSessions } from '../../workout-session/testing.ts'
import { openOn } from './pages.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'

const ADDRESS = STORE_ADDRESS.workoutSessions
const SESSIONS_V1 = JSON.stringify({ version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] })
const SESSIONS_NEWER = JSON.stringify({ version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [{ id: 's1' }] })
const logged: WorkoutSession = { id: ids.session('s2'), date: date('2026-10-06'), workoutDayId: null, exercises: [{ exerciseId: ids.exercise('x1'), sets: [{ done: true, reps: 8, kg: 40, rir: null }] }] }

const copies = (data: Record<string, string>, reason: string) => Object.keys(data).filter((k) => k.startsWith(`${ADDRESS}:${reason}:`))

describe.each([
  ['migrated', SESSIONS_V1],
  ['unreadable', SESSIONS_NEWER],
])('a %s document whose copy the storage refuses', (reason, original) => {
  const refusingCopies = () => {
    const storage = fullStorage({ [ADDRESS]: original })
    storage.refuse = (key) => key.startsWith(`${ADDRESS}:`)
    return storage
  }

  it('stays in place, and every save of the store fails and says the storage is full', () => {
    const storage = refusingCopies()
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    expect(page.storageFull()).toBe(false)
    expect(saveStore(page, 'workoutSessions', loaded)).toBe(false)
    expect(page.storageFull()).toBe(true)
    expect(page.unreadStores()).toEqual([])
    expect(saveStore(page, 'workoutSessions', [...loaded, logged])).toBe(false)
    expect(storage.data).toEqual({ [ADDRESS]: original })
  })

  it('is kept aside and then replaced by the first save after the storage has room', () => {
    const storage = refusingCopies()
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    saveStore(page, 'workoutSessions', loaded)
    storage.refuse = () => false
    expect(saveStore(page, 'workoutSessions', [...loaded, logged])).toBe(true)
    expect(page.storageFull()).toBe(false)
    expect(copies(storage.data, reason).map((k) => storage.data[k])).toEqual([original])
    expect(JSON.parse(storage.data[ADDRESS]).sessions.map((s: { id: string }) => s.id)).toContain('s2')
  })

  it('is kept aside when the browser starts full and then starts again with room', () => {
    const storage = refusingCopies()
    const page = openOn(storage)
    saveStore(page, 'workoutSessions', page.loadAll().workoutSessions)
    expect(storage.data[ADDRESS]).toBe(original)
    storage.refuse = () => false
    const again = page.loadAll().workoutSessions
    expect(saveStore(page, 'workoutSessions', [...again, logged])).toBe(true)
    expect(copies(storage.data, reason).map((k) => storage.data[k])).toEqual([original])
  })
})

describe('a store whose uncopied original another write replaced', () => {
  it('is saved again, since the original is no longer there to lose', () => {
    const storage = fullStorage({ [ADDRESS]: SESSIONS_V1 })
    const page = openOn(storage)
    storage.refuse = (key) => key.startsWith(`${ADDRESS}:`)
    const loaded = page.loadAll().workoutSessions
    storage.data[ADDRESS] = JSON.stringify(storedSessions([]))
    expect(saveStore(page, 'workoutSessions', [...loaded, logged])).toBe(true)
  })
})
