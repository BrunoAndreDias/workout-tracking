import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { note, newerVersion } from '../../../domain/workoutFixtures.ts'
import { sessionsRead, storedSessions } from '../../workout-session/testing.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { openOn, storedExercises } from './pages.ts'
import { saveStore } from '../testing.ts'

const ADDRESS = STORE_ADDRESS.workoutSessions
const copies = (data: Record<string, string>, kind: 'migrated' | 'unreadable') =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${ADDRESS}:${kind}:`))
    .map(([, v]) => v)

const FULL = {
  id: 's1',
  date: '2026-10-06',
  workoutDayId: 'd1',
  exercises: [
    {
      exerciseId: 'e1',
      sets: [{ done: true, kg: 10, reps: 12, rir: 2 }],
      target: { kg: 10, reps: 12, rir: 3, rirMax: 5, light: true },
      reason: 'Última: 10 kg × 12 · RIR 2, alvo 3–5. Faz 12 com 10 kg.',
      note: note('Pulso', '2026-10-06T19:12:00'),
    },
  ],
  note: note('Bom treino', '2026-10-06T19:30:00'),
  feel: 4,
  after: [{ date: '2026-10-07', exerciseId: 'e1', note: note('Pulso ainda dói', '2026-10-07T08:10:00') }],
}

describe('workout sessions at the current version', () => {
  it('saves every optional key and reads each one back', () => {
    const storage = memoryStorage(storedExercises('e1'))
    const page = openOn(storage)
    saveStore(page, 'workoutSessions', sessionsRead(storedSessions([FULL])))
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [FULL] })
    expect(page.loadAll().workoutSessions).toEqual([FULL])
  })

  it('saves an Exercise RIR at the current version and reads it back', () => {
    const held = { ...FULL, exercises: [{ ...FULL.exercises[0], rir: 1 }] }
    const storage = memoryStorage(storedExercises('e1'))
    const page = openOn(storage)
    saveStore(page, 'workoutSessions', sessionsRead(storedSessions([held])))
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [held] })
    expect(page.loadAll().workoutSessions).toEqual([held])
  })

  it('saves a pain score and a lower-load mark at the current version and reads them back', () => {
    const scored = { ...FULL, exercises: [{ ...FULL.exercises[0], pain: 7, lowerLoad: true }] }
    const storage = memoryStorage(storedExercises('e1'))
    const page = openOn(storage)
    saveStore(page, 'workoutSessions', sessionsRead(storedSessions([scored])))
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [scored] })
    expect(page.loadAll().workoutSessions).toEqual([scored])
  })

  it('reads a version 8 document with no pain, keeping its text aside before saving it at the current version', () => {
    const held = { ...FULL, exercises: [{ ...FULL.exercises[0], rir: 1 }] }
    const v8 = JSON.stringify({ version: 8, sessions: [held] })
    const storage = memoryStorage({ ...storedExercises('e1'), [ADDRESS]: v8 })
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    expect(loaded).toEqual([held])
    saveStore(page, 'workoutSessions', loaded)
    expect(copies(storage.data, 'migrated')).toEqual([v8])
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [held] })
  })

  it('reads a version 7 document unchanged, keeping its text aside before saving it at the current version', () => {
    const v7 = JSON.stringify({ version: 7, sessions: [FULL] })
    const storage = memoryStorage({ ...storedExercises('e1'), [ADDRESS]: v7 })
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    expect(loaded).toEqual([FULL])
    saveStore(page, 'workoutSessions', loaded)
    expect(copies(storage.data, 'migrated')).toEqual([v7])
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [FULL] })
  })

  it('reads a version 4 document with no reason, keeping its text aside before saving it at the current version', () => {
    const { reason: _reason, ...withoutReason } = FULL.exercises[0]
    const old = { ...FULL, exercises: [withoutReason] }
    const v4 = JSON.stringify({ version: 4, sessions: [old] })
    const storage = memoryStorage({ ...storedExercises('e1'), [ADDRESS]: v4 })
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    expect(loaded[0].exercises[0]).not.toHaveProperty('reason')
    saveStore(page, 'workoutSessions', loaded)
    expect(copies(storage.data, 'migrated')).toEqual([v4])
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [old] })
  })

  it('reads a version 3 document with all its keys but the reason, keeping its text aside before saving it at the current version', () => {
    const v3 = JSON.stringify({ version: 3, sessions: [FULL] })
    const storage = memoryStorage({ ...storedExercises('e1'), [ADDRESS]: v3 })
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    expect(loaded[0].exercises[0]).not.toHaveProperty('reason')
    saveStore(page, 'workoutSessions', loaded)
    expect(copies(storage.data, 'migrated')).toEqual([v3])
  })

  it('is refused, not rewritten, by a build that knows only an older version', () => {
    const newer = JSON.stringify({ version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [{ ...FULL, later: true }] })
    const storage = memoryStorage({ [ADDRESS]: newer })
    openOn(storage).openAll()
    expect(copies(storage.data, 'unreadable')).toEqual([newer])
    expect(storage.data[ADDRESS]).toBe(newer)
  })

})

describe('a document this build refuses', () => {
  it('leaves a newer Workout Plans document in place as the app starts with empty plans', () => {
    const newer = JSON.stringify({ version: newerVersion(WORKOUT_PLANS_SCHEMA_VERSION), plans: [{ id: 'p1' }], activePlanId: 'p1' })
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: newer })
    openOn(storage).openAll()
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(newer)
  })

  it('writes over a refused document once the user changes that store', () => {
    const newer = JSON.stringify({ version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [] })
    const storage = memoryStorage({ [ADDRESS]: newer })
    const page = openOn(storage)
    page.loadAll()
    saveStore(page, 'workoutSessions', sessionsRead(storedSessions([FULL])))
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [FULL] })
    expect(copies(storage.data, 'unreadable')).toEqual([newer])
  })
})

describe('the text a sessions save writes', () => {
  it('is what JSON.stringify writes for the whole document, with every optional key', () => {
    const storage = memoryStorage({})
    const sessions = sessionsRead({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [FULL, { ...FULL, id: 's2' }] })
    expect(saveStore(openOn(storage), 'workoutSessions', sessions)).toBe(true)
    expect(storage.data[ADDRESS]).toBe(JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions }))
  })
})
