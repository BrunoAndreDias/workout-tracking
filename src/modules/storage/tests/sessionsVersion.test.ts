import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { note, newerVersion, storedSessions } from '../../../domain/workoutFixtures.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION, parseWorkoutSessions } from '../../../domain/workoutStorage.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { openOn, storedExercises } from './pages.ts'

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
    page.saveStore('workoutSessions', expectPresent(parseWorkoutSessions(storedSessions([FULL]))))
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [FULL] })
    expect(page.loadAll().workoutSessions).toEqual([FULL])
  })

  it('reads a version 4 document with no reason, keeping its text aside before saving it at the current version', () => {
    const { reason: _reason, ...withoutReason } = FULL.exercises[0]
    const old = { ...FULL, exercises: [withoutReason] }
    const v4 = JSON.stringify({ version: 4, sessions: [old] })
    const storage = memoryStorage({ ...storedExercises('e1'), [ADDRESS]: v4 })
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    expect(loaded[0].exercises[0]).not.toHaveProperty('reason')
    page.saveStore('workoutSessions', loaded)
    expect(copies(storage.data, 'migrated')).toEqual([v4])
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [old] })
  })

  it('reads a version 3 document with all its keys but the reason, keeping its text aside before saving it at the current version', () => {
    const v3 = JSON.stringify({ version: 3, sessions: [FULL] })
    const storage = memoryStorage({ ...storedExercises('e1'), [ADDRESS]: v3 })
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    expect(loaded[0].exercises[0]).not.toHaveProperty('reason')
    page.saveStore('workoutSessions', loaded)
    expect(copies(storage.data, 'migrated')).toEqual([v3])
  })

  it('reads an empty reason as none, and still refuses one that is not text', () => {
    const empty = { ...FULL, exercises: [{ ...FULL.exercises[0], reason: '' }] }
    const loaded = expectPresent(parseWorkoutSessions(storedSessions([empty])))
    expect(loaded[0].exercises[0]).not.toHaveProperty('reason')
  })

  it('ignores a stray reason key in a version 4 document', () => {
    const stray = { ...FULL, exercises: [{ ...FULL.exercises[0], reason: 7 }] }
    const loaded = expectPresent(parseWorkoutSessions({ version: 4, sessions: [stray] }))
    expect(loaded[0].exercises[0]).not.toHaveProperty('reason')
    const text = expectPresent(parseWorkoutSessions({ version: 4, sessions: [{ ...FULL, exercises: [{ ...FULL.exercises[0], reason: 'Última: x' }] }] }))
    expect(text[0].exercises[0]).not.toHaveProperty('reason')
  })

  it('refuses a reason that is not text', () => {
    const bad = { ...FULL, exercises: [{ ...FULL.exercises[0], reason: 7 }] }
    expect(parseWorkoutSessions(storedSessions([bad]))).toBeNull()
  })

  it('is refused, not rewritten, by a build that knows only an older version', () => {
    const newer = JSON.stringify({ version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [{ ...FULL, later: true }] })
    const storage = memoryStorage({ [ADDRESS]: newer })
    const page = openOn(storage)
    const opened = page.openAll()
    expect(opened.data.workoutSessions).toEqual([])
    expect(opened.migrated).toEqual([])
    page.saveMigrated(opened)
    expect(copies(storage.data, 'unreadable')).toEqual([newer])
    expect(storage.data[ADDRESS]).toBe(newer)
  })

})

describe('a document this build refuses', () => {
  it('leaves a newer Workout Plans document in place as the app starts with empty plans', () => {
    const newer = JSON.stringify({ version: newerVersion(WORKOUT_PLANS_SCHEMA_VERSION), plans: [{ id: 'p1' }], activePlanId: 'p1' })
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: newer })
    const page = openOn(storage)
    const opened = page.openAll()
    expect(opened.data.workoutPlans).toEqual({ plans: [], activePlanId: null })
    page.saveMigrated(opened)
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(newer)
  })

  it('writes over a refused document once the user changes that store', () => {
    const newer = JSON.stringify({ version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [] })
    const storage = memoryStorage({ [ADDRESS]: newer })
    const page = openOn(storage)
    page.loadAll()
    page.saveStore('workoutSessions', expectPresent(parseWorkoutSessions(storedSessions([FULL]))))
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [FULL] })
    expect(copies(storage.data, 'unreadable')).toEqual([newer])
  })
})

describe('the text a sessions save writes', () => {
  it('is what JSON.stringify writes for the whole document, with every optional key', () => {
    const storage = memoryStorage({})
    const sessions = expectPresent(parseWorkoutSessions({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [FULL, { ...FULL, id: 's2' }] }))
    expect(openOn(storage).saveStore('workoutSessions', sessions)).toBe(true)
    expect(storage.data[ADDRESS]).toBe(JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions }))
  })
})
