import { describe, expect, it } from 'vitest'
import { at, date, done, note, pending, REMO, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import type { SessionChange } from '../sessionChange.ts'
import { readWorkoutSessions } from '../sessionsDocument.ts'
import { storedSessions } from '../testing.ts'
import { on, refusal, S1 } from './sessionFixtures.ts'

const one = on([{ exerciseId: SUPINO, sets: [pending(8, 60)] }])
const withCardio = { ...one, cardio: { done: false, minutes: 20, at: 1 } } as const
const feel: SessionChange = { type: 'setSessionFeel', sessionId: S1, feel: 4 }
const set = { type: 'setSetKg', sessionId: S1, exerciseId: SUPINO, index: 0 } as const
const afterEffect = (on: string) => ({ date: date(on), exerciseId: SUPINO, note: note('Ombro', `${on}T08:00:00`) })

const stored = (session: object) => JSON.parse(JSON.stringify(storedSessions([session])))
const readRefusal = (raw: unknown) => {
  const read = readWorkoutSessions(raw)
  return read.kind === 'refused' ? read.rule : read.kind
}

interface Row {
  readonly rule: string
  readonly change: readonly [WorkoutSession, SessionChange]
  readonly stored: unknown
}

const kg10000 = on([{ exerciseId: SUPINO, sets: [done(8, 10000)] }])
const reps7_5 = on([{ exerciseId: SUPINO, sets: [pending(7.5, 60)] }])
const rir11 = on([{ exerciseId: SUPINO, sets: [pending(8, 60, 11)] }])
const downward = on([{ exerciseId: SUPINO, sets: [pending(8, 60)], target: { kg: 60, reps: 8, rir: 3, rirMax: 1 } }])
const twice = on([{ exerciseId: SUPINO, sets: [] }, { exerciseId: SUPINO, sets: [] }])
const sameDay = { ...one, after: [afterEffect('2026-10-06')] }
const twoOnOneDate = { ...one, after: [afterEffect('2026-10-07'), afterEffect('2026-10-07')] }
const pastTheRows = { ...one, cardio: { done: false, minutes: 20, at: 2 } } as const
const partMinutes = { ...one, cardio: { done: false, minutes: 2.5, at: 1 } } as const

const unknownMember = { ...one, supersets: [[{ exerciseId: SUPINO, offset: 0 }, { exerciseId: REMO, offset: 0 }]] }
const alone = { ...one, supersets: [[{ exerciseId: SUPINO, offset: 0 }]] }
const inTwo = { ...on([{ exerciseId: SUPINO, sets: [] }, { exerciseId: REMO, sets: [] }]), supersets: [[{ exerciseId: SUPINO, offset: 0 }, { exerciseId: REMO, offset: 0 }], [{ exerciseId: SUPINO, offset: 0 }, { exerciseId: REMO, offset: 0 }]] }
const SUPERSET_RULE = 'a superset holds two or more Exercises of the session, each in at most one superset, with a whole offset'

const table: readonly Row[] = [
  { rule: SUPERSET_RULE, change: [one, { type: 'setSupersets', sessionId: S1, supersets: unknownMember.supersets }], stored: stored(unknownMember) },
  { rule: SUPERSET_RULE, change: [inTwo, feel], stored: stored(inTwo) },
  { rule: 'kg are 0 to 9999, or none', change: [one, { ...set, kg: 10000 }], stored: stored(kg10000) },
  { rule: 'reps are whole, 0 to 9999, or none', change: [one, { ...set, type: 'setSetReps', reps: 7.5 }], stored: stored(reps7_5) },
  { rule: 'RIR is whole, 0 to 10', change: [one, { ...set, type: 'setSetRir', rir: 11 }], stored: stored(rir11) },
  { rule: 'a target’s kg, reps and RIR are in range, and its RIR range runs upward', change: [downward, feel], stored: stored(downward) },
  { rule: 'an Exercise appears once in a session', change: [twice, feel], stored: stored(twice) },
  {
    rule: 'an After-effect is dated after its session, on the session or one of its Exercises',
    change: [one, { type: 'setAfterEffect', sessionId: S1, date: date('2026-10-06'), exerciseId: SUPINO, text: 'Ombro', now: at('2026-10-06T21:00:00') }],
    stored: stored(sameDay),
  },
  { rule: 'one After-effect per date and Exercise', change: [twoOnOneDate, feel], stored: stored(twoOnOneDate) },
  { rule: 'a Cardio sits among the session’s rows', change: [pastTheRows, feel], stored: stored(pastTheRows) },
  { rule: 'logged Cardio minutes are whole, 0 to 9999, or none', change: [withCardio, { type: 'setSessionCardio', sessionId: S1, minutes: 2.5 }], stored: stored(partMinutes) },
]

describe('a stored session with a superset of one Exercise', () => {
  it('is refused, though a change never leaves one', () => {
    expect(readRefusal(stored(alone))).toBe(SUPERSET_RULE)
  })
})

describe('a session change and a stored session that break the same rule are both refused, naming it', () => {
  it.each(table.map((row) => [row.rule, row] as const))('%s', (rule, row) => {
    const [from, change] = row.change
    expect(refusal(from, change)).toBe(rule)
    expect(readRefusal(row.stored)).toBe(rule)
  })

  it('an Exercise RIR out of range, as for a set', () => {
    const exerciseRir11 = on([{ exerciseId: SUPINO, sets: [pending(8, 60)], rir: 11 }])
    expect(refusal(one, { type: 'setExerciseRir', sessionId: S1, exerciseId: SUPINO, rir: 11 })).toBe('RIR is whole, 0 to 10')
    expect(readRefusal(stored(exerciseRir11))).toBe('RIR is whole, 0 to 10')
  })

  it('a pain score out of range or not whole', () => {
    const pain11 = on([{ exerciseId: SUPINO, sets: [pending(8, 60)], pain: 11 }])
    for (const pain of [-1, 11, 5.5]) expect(refusal(one, { type: 'setExercisePain', sessionId: S1, exerciseId: SUPINO, pain })).toBe('a pain score is whole, 0 to 10')
    expect(readRefusal(stored(pain11))).toBe('a pain score is whole, 0 to 10')
  })

  it('a lower-load mark on an Exercise with pain of 5 or less, or none', () => {
    const rule = 'a lower-load mark is true, on an Exercise with pain above 5'
    const mild = on([{ exerciseId: SUPINO, sets: [pending(8, 60)], pain: 5 }])
    expect(refusal(one, { type: 'lowerLoadAfterPain', sessionId: S1, exerciseId: SUPINO })).toBe(rule)
    expect(refusal(mild, { type: 'lowerLoadAfterPain', sessionId: S1, exerciseId: SUPINO })).toBe(rule)
    expect(readRefusal(stored(on([{ exerciseId: SUPINO, sets: [], pain: 5, lowerLoad: true }])))).toBe(rule)
  })

  it('any change to a session that already breaks a rule is refused, naming it', () => {
    expect(refusal(kg10000, { type: 'setSessionFeel', sessionId: S1, feel: 2 })).toBe('kg are 0 to 9999, or none')
  })
})

describe('a stored document refused for what no single session change can do', () => {
  it('two sessions under one id', () => {
    expect(readRefusal(storedSessions([one, one]))).toBe('session ids are unique')
  })

  it('a value of the wrong JSON type, such as kg as text', () => {
    expect(readRefusal(stored({ ...one, exercises: [{ exerciseId: REMO, sets: [{ done: false, kg: '60', reps: 8, rir: null }] }] }))).toBe('the stored document has the stored shape')
  })

  it('a done set with no reps, which ticking or clearing reps never leaves', () => {
    expect(readRefusal(stored({ ...one, exercises: [{ exerciseId: REMO, sets: [{ done: true, kg: 60, reps: null, rir: null }] }] }))).toBe('a done set has reps')
  })

  it('a done Cardio with no minutes, which ticking or clearing minutes never leaves', () => {
    expect(readRefusal(stored({ ...one, cardio: { done: true, minutes: null, at: 1 } }))).toBe('a done Cardio has minutes')
  })

  it('a target marked light with anything but true, which only a start writes', () => {
    expect(readRefusal(stored({ ...one, exercises: [{ exerciseId: SUPINO, sets: [], target: { kg: 60, reps: 8, rir: 2, light: false } }] }))).toBe('a target is marked light with true, or not at all')
  })

  it('an Exercise RIR that is not a number', () => {
    expect(readRefusal(stored({ ...one, exercises: [{ exerciseId: SUPINO, sets: [], rir: '2' }] }))).toBe('the stored document has the stored shape')
  })

  it('a pain score that is not a number, and a lower-load mark that is not true', () => {
    expect(readRefusal(stored({ ...one, exercises: [{ exerciseId: SUPINO, sets: [], pain: '6' }] }))).toBe('the stored document has the stored shape')
    expect(readRefusal(stored({ ...one, exercises: [{ exerciseId: SUPINO, sets: [], pain: 6, lowerLoad: false }] }))).toBe('a lower-load mark is true, on an Exercise with pain above 5')
  })

  it('a reason that is not text, which only a start writes', () => {
    expect(readRefusal(stored({ ...one, exercises: [{ exerciseId: SUPINO, sets: [], reason: 7 }] }))).toBe('a reason is text')
  })

  it('a kept plan out of range, a blank kept day name, or either on a session started blank, which only a start writes', () => {
    const fromDay = { ...one, workoutDayId: 'd1' }
    expect(readRefusal(stored({ ...fromDay, exercises: [{ exerciseId: SUPINO, sets: [], planned: { role: 'main', sets: 0, reps: { min: 6, max: 8 } } }] }))).toBe('a kept plan has a Role, 1 to 9999 sets and a rep range')
    expect(readRefusal(stored({ ...fromDay, dayName: '' }))).toBe('a kept Workout Day name is not blank')
    expect(readRefusal(stored({ ...one, dayName: 'Push' }))).toBe('only a session started from a Workout Day keeps its plan')
    expect(readRefusal(stored({ ...one, exercises: [{ exerciseId: SUPINO, sets: [], planned: { role: 'main', sets: 3, reps: { min: 6, max: 8 } } }] }))).toBe('only a session started from a Workout Day keeps its plan')
  })
})
