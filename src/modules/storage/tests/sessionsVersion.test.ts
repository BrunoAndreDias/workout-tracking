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
  const WITHOUT_REASON = { ...FULL, exercises: [(({ reason: _reason, ...rest }) => rest)(FULL.exercises[0])] }
  const HELD_RIR = { ...FULL, exercises: [{ ...FULL.exercises[0], rir: 1 }] }

  it.each([
    ['every optional key', FULL],
    ['an Exercise RIR', HELD_RIR],
    ['a pain score and a lower-load mark', { ...FULL, exercises: [{ ...FULL.exercises[0], pain: 7, lowerLoad: true }] }],
    ['a superset', { ...FULL, exercises: [FULL.exercises[0], { exerciseId: 'e2', sets: [{ done: false, kg: null, reps: null, rir: null }] }], supersets: [[{ exerciseId: 'e1', offset: 1 }, { exerciseId: 'e2', offset: -1 }]] }],
  ])('saves %s at the current version and reads it back', (_, held) => {
    const storage = memoryStorage(storedExercises('e1', 'e2'))
    const page = openOn(storage)
    saveStore(page, 'workoutSessions', sessionsRead(storedSessions([held])))
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [held] })
    expect(page.loadAll().workoutSessions).toEqual([held])
  })

  it.each([
    [9, FULL, FULL],
    [8, HELD_RIR, HELD_RIR],
    [7, FULL, FULL],
    [4, WITHOUT_REASON, WITHOUT_REASON],
    [3, FULL, WITHOUT_REASON],
  ])('reads a version %i document, keeping its text aside before saving it at the current version', (version, stored, expected) => {
    const text = JSON.stringify({ version, sessions: [stored] })
    const storage = memoryStorage({ ...storedExercises('e1'), [ADDRESS]: text })
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    expect(loaded).toEqual([expected])
    saveStore(page, 'workoutSessions', loaded)
    expect(copies(storage.data, 'migrated')).toEqual([text])
    expect(JSON.parse(storage.data[ADDRESS])).toEqual({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [expected] })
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
