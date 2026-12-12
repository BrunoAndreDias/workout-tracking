import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { parseWorkoutSessions, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { parseWorkoutPlans, WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { ids, newerVersion, storedSessions } from '../../../domain/workoutFixtures.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { openOn, storedExercises } from './pages.ts'

const SET = { done: true, kg: 62.5, reps: 8, rir: 2 }
const SESSION = {
  id: 's1',
  date: '2026-10-06',
  workoutDayId: 'd1',
  exercises: [
    {
      exerciseId: 'e1',
      sets: [SET, { done: true, kg: null, reps: 10, rir: null }, { done: false, kg: 60, reps: 8, rir: null }],
      target: { kg: 62.5, reps: 8, rir: 2 },
      note: { text: 'Pulso dir. a doer na última', createdAt: '2026-10-06T19:12:00', updatedAt: '2026-10-06T19:12:00' },
    },
  ],
  note: { text: 'Ombro ok', createdAt: '2026-10-06T19:30:00', updatedAt: '2026-10-06T19:41:00' },
}
const sessions = (...list: unknown[]) => storedSessions(list)
const withSets = (sets: unknown[]) => sessions({ ...SESSION, exercises: [{ exerciseId: 'e1', sets }] })

const ROW = { exerciseId: 'e1', role: 'main', sets: 4, reps: { min: 6, max: 6 } }
const RUN = { exerciseId: 'e1', weeks: 10, since: '2026-09-28' }
const day = (id: string, exercises: object[] = []) => ({ id, name: id, exercises })
const DAYS = [day('d1', [ROW]), day('d2'), day('d3')]
const BLOCK = { id: 'b1', name: 'Bloco A', weeks: 2, light: true, days: DAYS, runs: [RUN] }
const PLAN = { id: 'p1', name: 'Força', split: 'ppf', blocks: [BLOCK], start: { blockId: 'b1', since: '2026-10-05' } }
const plans = (...list: unknown[]) => ({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans: list, activePlanId: 'p1' })

const AFTER = [
  { date: '2026-10-07', exerciseId: null, note: { text: 'Pernas pesadas', createdAt: '2026-10-07T08:10:00', updatedAt: '2026-10-07T08:10:00' } },
  { date: '2026-10-08', exerciseId: 'e1', note: { text: 'Pulso ainda dói', createdAt: '2026-10-08T09:00:00', updatedAt: '2026-10-08T09:20:00' } },
]

describe('workout storage', () => {
  it('reads back what it saved', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    page.saveStore('exercises', [{ id: ids.exercise('e1'), name: 'Supino' }])
    page.saveStore('workoutPlans', expectPresent(parseWorkoutPlans(plans(PLAN))))
    page.saveStore('workoutSessions', expectPresent(parseWorkoutSessions(sessions(SESSION))))
    const { exercises, workoutPlans, workoutSessions } = page.loadAll()
    expect({ exercises, workoutPlans, workoutSessions }).toEqual({ exercises: [{ id: 'e1', name: 'Supino' }], workoutPlans: { plans: [PLAN], activePlanId: 'p1' }, workoutSessions: [SESSION] })
  })

  it('puts a plans document of an older version aside and starts with no plan', () => {
    const { runs: _, ...v4Block } = BLOCK
    const text = JSON.stringify({ version: 4, plans: [{ ...PLAN, blocks: [{ ...v4Block, days: [day('d1', [{ ...ROW, weeks: 10, since: null }]), DAYS[1], DAYS[2]] }] }], activePlanId: 'p1' })
    const storage = memoryStorage({ [STORE_ADDRESS.workoutPlans]: text })
    expect(openOn(storage).loadAll().workoutPlans).toEqual({ plans: [], activePlanId: null })
    const copies = Object.entries(storage.data).filter(([k]) => k.startsWith(`${STORE_ADDRESS.workoutPlans}:unreadable:`))
    expect(copies.map(([, v]) => v)).toEqual([text])
  })

  it('reads back a session’s end feel and After-effects', () => {
    const storage = memoryStorage(storedExercises('e1'))
    const page = openOn(storage)
    page.saveStore('workoutSessions', expectPresent(parseWorkoutSessions(sessions({ ...SESSION, feel: 4, after: AFTER }))))
    expect(page.loadAll().workoutSessions).toEqual([{ ...SESSION, feel: 4, after: AFTER }])
  })

  it('reads a session stored before end feel and After-effects with neither key', () => {
    const [session] = expectPresent(parseWorkoutSessions(sessions(SESSION)))
    expect(['feel' in session, 'after' in session]).toEqual([false, false])
  })

  it('reads back a kept target that aimed at a RIR range, and one without `rirMax` as a single RIR', () => {
    const ranged = { ...SESSION, exercises: [{ ...SESSION.exercises[0], target: { kg: 10, reps: 12, rir: 1, rirMax: 3 } }] }
    const storage = memoryStorage(storedExercises('e1'))
    const page = openOn(storage)
    page.saveStore('workoutSessions', expectPresent(parseWorkoutSessions(sessions(ranged, { ...SESSION, id: 's2' }))))
    expect(page.loadAll().workoutSessions).toEqual([ranged, { ...SESSION, id: 's2' }])
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toContain(`"version":${WORKOUT_SESSIONS_SCHEMA_VERSION}`)
  })

  it('reads back a kept light target', () => {
    const light = { ...SESSION, exercises: [{ ...SESSION.exercises[0], target: { kg: 10, reps: 12, rir: 3, rirMax: 5, light: true } }] }
    const storage = memoryStorage(storedExercises('e1'))
    const page = openOn(storage)
    page.saveStore('workoutSessions', expectPresent(parseWorkoutSessions(sessions(light))))
    expect(page.loadAll().workoutSessions).toEqual([light])
    expect(storage.data[STORE_ADDRESS.workoutSessions]).toContain(`"version":${WORKOUT_SESSIONS_SCHEMA_VERSION}`)
  })

  it('reads an empty After-effects list as none', () => {
    const [session] = expectPresent(parseWorkoutSessions(sessions({ ...SESSION, after: [] })))
    expect(session).toEqual(SESSION)
  })

  it('reads a version 2 set with reps as done and an empty one as pending, with no RIR and no target', () => {
    const v2 = { ...SESSION, exercises: [{ exerciseId: 'e1', sets: [{ reps: 8, kg: 62.5 }, { reps: null, kg: 60 }], target: { kg: 1, reps: 1, rir: 1 } }] }
    expect(parseWorkoutSessions({ version: 2, sessions: [v2] })?.[0].exercises).toEqual([
      {
        exerciseId: 'e1',
        sets: [
          { done: true, kg: 62.5, reps: 8, rir: null },
          { done: false, kg: 60, reps: null, rir: null },
        ],
      },
    ])
  })

  it('reads a version 1 plain-text note as written at midday of the session, and an empty one as no note', () => {
    const { note: _, ...bare } = SESSION
    const v1 = { ...bare, exercises: [{ exerciseId: 'e1', sets: [] }] }
    expect(parseWorkoutSessions({ version: 1, sessions: [{ ...v1, notes: 'Ombro ok' }, { ...v1, id: 's2', notes: '' }] })).toEqual([
      { ...v1, note: { text: 'Ombro ok', createdAt: '2026-10-06T12:00:00', updatedAt: '2026-10-06T12:00:00' } },
      { ...v1, id: 's2' },
    ])
  })

  it.each([
    ['an unknown version', { version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [] }],
    ['a bad date', sessions({ ...SESSION, date: '2026-02-30' })],
    ['negative kg', withSets([{ ...SET, kg: -1 }])],
    ['a done set with no reps', withSets([{ ...SET, reps: null }])],
    ['a set with no done key', withSets([{ kg: 60, reps: 8, rir: null }])],
    ['a RIR of 11', withSets([{ ...SET, rir: 11 }])],
    ['a target with no RIR', sessions({ ...SESSION, exercises: [{ ...SESSION.exercises[0], target: { kg: 60, reps: 8 } }] })],
    ['a target whose RIR range is upside down', sessions({ ...SESSION, exercises: [{ ...SESSION.exercises[0], target: { kg: 60, reps: 8, rir: 3, rirMax: 1 } }] })],
    ['a target whose `light` is not true', sessions({ ...SESSION, exercises: [{ ...SESSION.exercises[0], target: { kg: 60, reps: 8, rir: 2, light: false } }] })],
    ['a target whose RIR range is one RIR', sessions({ ...SESSION, exercises: [{ ...SESSION.exercises[0], target: { kg: 60, reps: 8, rir: 2, rirMax: 2 } }] })],
    ['an exercise twice', sessions({ ...SESSION, exercises: [SESSION.exercises[0], SESSION.exercises[0]] })],
    ['a repeated session id', sessions(SESSION, SESSION)],
    ['a blank note', sessions({ ...SESSION, note: { ...SESSION.note, text: '' } })],
    ['an exercise note with no times', sessions({ ...SESSION, exercises: [{ ...SESSION.exercises[0], note: { text: 'x' } }] })],
    ['a version 1 session without notes', { version: 1, sessions: [{ ...SESSION, note: undefined }] }],
    ['an end feel of 0', sessions({ ...SESSION, feel: 0 })],
    ['an end feel of null', sessions({ ...SESSION, feel: null })],
    ['After-effects that are not a list', sessions({ ...SESSION, after: {} })],
    ['an After-effect on the session’s own date', sessions({ ...SESSION, after: [{ ...AFTER[0], date: '2026-10-06' }] })],
    ['an After-effect on an Exercise not in the session', sessions({ ...SESSION, after: [{ ...AFTER[0], exerciseId: 'e9' }] })],
    ['an After-effect with no exerciseId key', sessions({ ...SESSION, after: [{ date: '2026-10-07', note: AFTER[0].note }] })],
    ['an After-effect with a blank note', sessions({ ...SESSION, after: [{ ...AFTER[0], note: { ...AFTER[0].note, text: ' ' } }] })],
    ['two After-effects on one date and Exercise', sessions({ ...SESSION, after: [AFTER[1], { ...AFTER[1], note: AFTER[0].note }] })],
  ])('rejects sessions with %s', (_, raw) => {
    expect(parseWorkoutSessions(raw)).toBe(null)
  })

  it('keeps an unreadable sessions document aside before starting empty', () => {
    const text = JSON.stringify({ version: 1, sessions: [{ ...SESSION, notes: 3 }] })
    const storage = memoryStorage({ [STORE_ADDRESS.workoutSessions]: text })
    const page = openOn(storage)
    expect(page.loadAll().workoutSessions).toEqual([])
    const copies = Object.entries(storage.data).filter(([k]) => k.startsWith(`${STORE_ADDRESS.workoutSessions}:unreadable:`))
    expect(copies.map(([, v]) => v)).toEqual([text])
  })
})
