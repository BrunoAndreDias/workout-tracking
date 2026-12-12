import { describe, expect, it } from 'vitest'
import { done, newerVersion, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { parseWorkoutSessions, sessionsToDoc, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../sessionsDocument.ts'
import { storedSessions } from '../testing.ts'
import { AFTER, FULL, NOTE, SESSION, SET, sessions, withCardio, withExercise, withSets } from './documentFixtures.ts'

const readBack = (raw: unknown) => {
  const read = expectPresent(parseWorkoutSessions(raw))
  return parseWorkoutSessions(JSON.parse(JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, ...sessionsToDoc(read) })))
}

describe('the sessions document', () => {
  it('writes every optional key and reads each one back', () => {
    expect(readBack(storedSessions([FULL]))).toEqual([FULL])
    expect(readBack(sessions(SESSION, { ...SESSION, id: 's2', feel: 4, after: AFTER }))).toEqual([SESSION, { ...SESSION, id: 's2', feel: 4, after: AFTER }])
  })

  it('reads back a kept target that aimed at a RIR range, a light one, and one without `rirMax` as a single RIR', () => {
    const ranged = withExercise({ target: { kg: 10, reps: 12, rir: 1, rirMax: 3 } })
    const light = { ...withExercise({ target: { kg: 10, reps: 12, rir: 3, rirMax: 5, light: true } }), id: 's2' }
    expect(readBack(sessions(ranged, light, { ...SESSION, id: 's3' }))).toEqual([ranged, light, { ...SESSION, id: 's3' }])
  })

  it('reads a Cardio and writes it back', () => {
    expect(readBack(withCardio({ done: true, minutes: 25, at: 1 }))?.[0].cardio).toEqual({ done: true, minutes: 25, at: 1 })
  })

  it('reads a session with no end feel and no After-effects with neither key, and an empty After-effects list as none', () => {
    const [session] = expectPresent(parseWorkoutSessions(sessions(SESSION)))
    expect(['feel' in session, 'after' in session]).toEqual([false, false])
    expect(parseWorkoutSessions(sessions({ ...SESSION, after: [] }))).toEqual([SESSION])
  })

  it('reads a note and a target, and leaves out the ones not stored', () => {
    const bare = { id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [{ exerciseId: 'e1', sets: [] }] }
    const target = { kg: 62.5, reps: 8, rir: 2 }
    const [read] = expectPresent(parseWorkoutSessions(sessions({ ...bare, note: NOTE, exercises: [{ ...bare.exercises[0], note: NOTE, target }] })))
    expect(read.note).toEqual(NOTE)
    expect(read.exercises[0]).toEqual({ exerciseId: 'e1', sets: [], note: NOTE, target })
    expect(parseWorkoutSessions(sessions(bare))).toEqual([bare])
  })

  it('reads a pending Cardio with no minutes, and one at 0', () => {
    expect(parseWorkoutSessions(withCardio({ done: false, minutes: null, at: 0 }))?.[0].cardio).toEqual({ done: false, minutes: null, at: 0 })
    expect(parseWorkoutSessions(withCardio({ done: true, minutes: 0, at: 1 }))?.[0].cardio).toEqual({ done: true, minutes: 0, at: 1 })
  })

  it('reads an empty reason as none', () => {
    const [read] = expectPresent(parseWorkoutSessions(storedSessions([{ ...FULL, exercises: [{ ...FULL.exercises[0], reason: '' }] }])))
    expect(read.exercises[0]).not.toHaveProperty('reason')
  })

  it('reads a set up to 9999 kg, and refuses one above', () => {
    const stored = (kg: number) => storedSessions([session('s1', '2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, kg)] }])])
    expect(parseWorkoutSessions(stored(9999))).not.toBeNull()
    expect(parseWorkoutSessions(stored(10000))).toBeNull()
  })

  it.each([
    ['an unknown version', { version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [] }],
    ['a bad date', sessions({ ...SESSION, date: '2026-02-30' })],
    ['negative kg', withSets([{ ...SET, kg: -1 }])],
    ['a done set with no reps', withSets([{ ...SET, reps: null }])],
    ['a set with no done key', withSets([{ kg: 60, reps: 8, rir: null }])],
    ['a RIR of 11', withSets([{ ...SET, rir: 11 }])],
    ['a null target', sessions(withExercise({ target: null }))],
    ['a target with no RIR', sessions(withExercise({ target: { kg: 60, reps: 8 } }))],
    ['a target with no reps', sessions(withExercise({ target: { kg: 60, rir: 2 } }))],
    ['a target whose RIR range is upside down', sessions(withExercise({ target: { kg: 60, reps: 8, rir: 3, rirMax: 1 } }))],
    ['a target whose `light` is not true', sessions(withExercise({ target: { kg: 60, reps: 8, rir: 2, light: false } }))],
    ['a target whose RIR range is one RIR', sessions(withExercise({ target: { kg: 60, reps: 8, rir: 2, rirMax: 2 } }))],
    ['a reason that is not text', storedSessions([{ ...FULL, exercises: [{ ...FULL.exercises[0], reason: 7 }] }])],
    ['an exercise twice', sessions({ ...SESSION, exercises: [SESSION.exercises[0], SESSION.exercises[0]] })],
    ['a repeated session id', sessions(SESSION, SESSION)],
    ['a null session note', sessions({ ...SESSION, note: null })],
    ['a blank note', sessions({ ...SESSION, note: { ...SESSION.note, text: '' } })],
    ['a blank session note', sessions({ ...SESSION, note: { ...NOTE, text: ' ' } })],
    ['a null exercise note', sessions(withExercise({ note: null }))],
    ['an exercise note with no times', sessions(withExercise({ note: { text: 'x' } }))],
    ['an exercise note with a bad time', sessions(withExercise({ note: { ...NOTE, createdAt: '2026-10-06' } }))],
    ['an end feel of 0', sessions({ ...SESSION, feel: 0 })],
    ['an end feel of null', sessions({ ...SESSION, feel: null })],
    ['After-effects that are not a list', sessions({ ...SESSION, after: {} })],
    ['an After-effect on the session’s own date', sessions({ ...SESSION, after: [{ ...AFTER[0], date: '2026-10-06' }] })],
    ['an After-effect on an Exercise not in the session', sessions({ ...SESSION, after: [{ ...AFTER[0], exerciseId: 'e9' }] })],
    ['an After-effect with no exerciseId key', sessions({ ...SESSION, after: [{ date: '2026-10-07', note: AFTER[0].note }] })],
    ['an After-effect with a blank note', sessions({ ...SESSION, after: [{ ...AFTER[0], note: { ...AFTER[0].note, text: ' ' } }] })],
    ['two After-effects on one date and Exercise', sessions({ ...SESSION, after: [AFTER[1], { ...AFTER[1], note: AFTER[0].note }] })],
    ['a done Cardio with no minutes', withCardio({ done: true, minutes: null, at: 0 })],
    ['a fraction of a Cardio minute', withCardio({ done: false, minutes: 2.5, at: 0 })],
    ['negative Cardio minutes', withCardio({ done: false, minutes: -1, at: 0 })],
    ['text Cardio minutes', withCardio({ done: false, minutes: '20', at: 0 })],
    ['a Cardio with no done', withCardio({ minutes: 20, at: 0 })],
    ['a Cardio past the last row', withCardio({ done: false, minutes: 20, at: 2 })],
    ['a Cardio with no place', withCardio({ done: false, minutes: 20 })],
    ['a null Cardio', withCardio(null)],
  ])('refuses the document for %s', (_, raw) => {
    expect(parseWorkoutSessions(raw)).toBeNull()
  })
})
