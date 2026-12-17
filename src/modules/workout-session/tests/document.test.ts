import { describe, expect, it } from 'vitest'
import { STORED_RULES } from '../../../domain/storedRead.ts'
import { done, newerVersion, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import { sessionsToDoc, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../sessionsDocument.ts'
import { sessionsRead, storedSessions } from '../testing.ts'
import { AFTER, FULL, NOTE, refusalOf, SESSION, SET, sessions, withCardio, withExercise, withSets } from './documentFixtures.ts'

const readBack = (raw: unknown) => {
  const read = sessionsRead(raw)
  return sessionsRead(JSON.parse(JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, ...sessionsToDoc(read) })))
}

describe('the sessions document', () => {
  it('writes every optional key and reads each one back', () => {
    expect(readBack(storedSessions([FULL]))).toEqual([FULL])
    expect(readBack(sessions(SESSION, { ...SESSION, id: 's2', feel: 4, after: AFTER }))).toEqual([SESSION, { ...SESSION, id: 's2', feel: 4, after: AFTER }])
  })

  it('writes an Exercise RIR and reads it back, and leaves the key out when there is none', () => {
    const held = withExercise({ rir: 1 })
    expect(readBack(sessions(held))).toEqual([held])
    const written = JSON.parse(JSON.stringify(sessionsToDoc(sessionsRead(sessions(SESSION)))))
    expect(written.sessions[0].exercises[0]).not.toHaveProperty('rir')
  })

  it('writes a pain score of 0 and a lower-load mark and reads them back, and leaves both keys out when there are none', () => {
    const none = withExercise({ pain: 0 })
    const lowered = { ...withExercise({ pain: 7, lowerLoad: true }), id: 's2' }
    expect(readBack(sessions(none, lowered))).toEqual([none, lowered])
    const written = JSON.parse(JSON.stringify(sessionsToDoc(sessionsRead(sessions(SESSION)))))
    expect(written.sessions[0].exercises[0]).not.toHaveProperty('pain')
    expect(written.sessions[0].exercises[0]).not.toHaveProperty('lowerLoad')
  })

  it('reads back a kept target that aimed at a RIR range, a light one, and one without `rirMax` as a single RIR', () => {
    const ranged = withExercise({ target: { kg: 10, reps: 12, rir: 1, rirMax: 3 } })
    const light = { ...withExercise({ target: { kg: 10, reps: 12, rir: 3, rirMax: 5, light: true } }), id: 's2' }
    expect(readBack(sessions(ranged, light, { ...SESSION, id: 's3' }))).toEqual([ranged, light, { ...SESSION, id: 's3' }])
  })

  it('writes the Workout Day name and each Exercise\'s plan a session kept at its start, and reads them back', () => {
    const planned = { role: 'secondary', sets: 3, reps: { min: 8, max: 10 } }
    const kept = { ...SESSION, dayName: 'Push', exercises: [{ ...SESSION.exercises[0], planned }, { exerciseId: 'e2', sets: [] }] }
    expect(readBack(sessions(kept))).toEqual([kept])
  })

  it('reads a Cardio and writes it back', () => {
    expect(readBack(withCardio({ done: true, minutes: 25, at: 1 }))[0].cardio).toEqual({ done: true, minutes: 25, at: 1 })
  })

  it('reads a session with no end feel and no After-effects with neither key, and an empty After-effects list as none', () => {
    const [session] = sessionsRead(sessions(SESSION))
    expect(['feel' in session, 'after' in session]).toEqual([false, false])
    expect(sessionsRead(sessions({ ...SESSION, after: [] }))).toEqual([SESSION])
  })

  it('reads a note and a target, and leaves out the ones not stored', () => {
    const bare = { id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [{ exerciseId: 'e1', sets: [] }] }
    const target = { kg: 62.5, reps: 8, rir: 2 }
    const [read] = sessionsRead(sessions({ ...bare, note: NOTE, exercises: [{ ...bare.exercises[0], note: NOTE, target }] }))
    expect(read.note).toEqual(NOTE)
    expect(read.exercises[0]).toEqual({ exerciseId: 'e1', sets: [], note: NOTE, target })
    expect(sessionsRead(sessions(bare))).toEqual([bare])
  })

  it('reads a pending Cardio with no minutes, and one at 0', () => {
    expect(sessionsRead(withCardio({ done: false, minutes: null, at: 0 }))[0].cardio).toEqual({ done: false, minutes: null, at: 0 })
    expect(sessionsRead(withCardio({ done: true, minutes: 0, at: 1 }))[0].cardio).toEqual({ done: true, minutes: 0, at: 1 })
  })

  it('reads an empty reason as none', () => {
    const [read] = sessionsRead(storedSessions([{ ...FULL, exercises: [{ ...FULL.exercises[0], reason: '' }] }]))
    expect(read.exercises[0]).not.toHaveProperty('reason')
  })

  it('reads a set up to 9999 kg, and refuses one above', () => {
    const stored = (kg: number) => storedSessions([session('s1', '2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, kg)] }])])
    expect(refusalOf(stored(9999))).toBeNull()
    expect(refusalOf(stored(10000))).toBe('kg are 0 to 9999, or none')
  })

  it.each([
    ['an unknown version', { version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [] }],
    ['a bad date', sessions({ ...SESSION, date: '2026-02-30' })],
    ['negative kg', withSets([{ ...SET, kg: -1 }])],
    ['a done set with no reps', withSets([{ ...SET, reps: null }])],
    ['a set with no done key', withSets([{ kg: 60, reps: 8, rir: null }])],
    ['a null target', sessions(withExercise({ target: null }))],
    ['a target with no RIR', sessions(withExercise({ target: { kg: 60, reps: 8 } }))],
    ['a target with no reps', sessions(withExercise({ target: { kg: 60, rir: 2 } }))],
    ['a target whose `light` is not true', sessions(withExercise({ target: { kg: 60, reps: 8, rir: 2, light: false } }))],
    ['a target whose RIR range is one RIR', sessions(withExercise({ target: { kg: 60, reps: 8, rir: 2, rirMax: 2 } }))],
    ['a reason that is not text', storedSessions([{ ...FULL, exercises: [{ ...FULL.exercises[0], reason: 7 }] }])],
    ['a null session note', sessions({ ...SESSION, note: null })],
    ['a blank note', sessions({ ...SESSION, note: { ...SESSION.note, text: '' } })],
    ['a blank session note', sessions({ ...SESSION, note: { ...NOTE, text: ' ' } })],
    ['a null exercise note', sessions(withExercise({ note: null }))],
    ['an exercise note with no times', sessions(withExercise({ note: { text: 'x' } }))],
    ['an exercise note with a bad time', sessions(withExercise({ note: { ...NOTE, createdAt: '2026-10-06' } }))],
    ['an end feel of 0', sessions({ ...SESSION, feel: 0 })],
    ['an end feel of null', sessions({ ...SESSION, feel: null })],
    ['After-effects that are not a list', sessions({ ...SESSION, after: {} })],
    ['an After-effect on an Exercise not in the session', sessions({ ...SESSION, after: [{ ...AFTER[0], exerciseId: 'e9' }] })],
    ['an After-effect with no exerciseId key', sessions({ ...SESSION, after: [{ date: '2026-10-07', note: AFTER[0].note }] })],
    ['an After-effect with a blank note', sessions({ ...SESSION, after: [{ ...AFTER[0], note: { ...AFTER[0].note, text: ' ' } }] })],
    ['a done Cardio with no minutes', withCardio({ done: true, minutes: null, at: 0 })],
    ['negative Cardio minutes', withCardio({ done: false, minutes: -1, at: 0 })],
    ['text Cardio minutes', withCardio({ done: false, minutes: '20', at: 0 })],
    ['a Cardio with no done', withCardio({ minutes: 20, at: 0 })],
    ['a Cardio with no place', withCardio({ done: false, minutes: 20 })],
    ['a null Cardio', withCardio(null)],
    ['a kept plan with no Role', sessions(withExercise({ planned: { sets: 3, reps: { min: 8, max: 10 } } }))],
    ['a kept plan with an unknown Role', sessions(withExercise({ planned: { role: 'warmup', sets: 3, reps: { min: 8, max: 10 } } }))],
    ['a kept plan of 0 sets', sessions(withExercise({ planned: { role: 'main', sets: 0, reps: { min: 8, max: 10 } } }))],
    ['a kept plan whose rep range runs down', sessions(withExercise({ planned: { role: 'main', sets: 3, reps: { min: 10, max: 8 } } }))],
    ['a kept plan with a rep range as text', sessions(withExercise({ planned: { role: 'main', sets: 3, reps: '8-10' } }))],
    ['a null kept plan', sessions(withExercise({ planned: null }))],
    ['a blank day name', sessions({ ...SESSION, dayName: ' ' })],
    ['a day name that is not text', sessions({ ...SESSION, dayName: 7 })],
    ['a day name on a session started blank', sessions({ ...SESSION, workoutDayId: null, dayName: 'Push' })],
  ])('refuses the document for %s', (_, raw) => {
    expect(refusalOf(raw)).toEqual(expect.any(String))
  })

  it.each([
    ['a document that is not an object', [], STORED_RULES.notDocument],
    ['an unknown version', { version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [] }, STORED_RULES.unknownVersion],
    ['a document with no version', { sessions: [] }, STORED_RULES.unknownVersion],
    ['sessions that are not a list', { version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: {} }, STORED_RULES.shape],
    ['a session of the wrong shape', sessions({ ...SESSION, date: 7 }), STORED_RULES.shape],
  ])('names the stored rule it refuses %s by', (_, raw, rule) => {
    expect(refusalOf(raw)).toBe(rule)
  })
})
