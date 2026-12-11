import { describe, expect, it } from 'vitest'
import { ids, PEITO, pending, session } from '../../../domain/workoutFixtures.ts'
import type { SessionChange } from '../sessionChange.ts'
import { log, refusal, S1 } from './sessionFixtures.ts'

const add: SessionChange = { type: 'addSessionCardio', sessionId: S1 }
const minutes = (m: number | null): SessionChange => ({ type: 'setSessionCardio', sessionId: S1, minutes: m })
const markDone = (done: boolean): SessionChange => ({ type: 'setSessionCardioDone', sessionId: S1, done })
const remove: SessionChange = { type: 'removeSessionCardio', sessionId: S1 }
const blank = session('s1', '2026-10-06', [])
const fromDay = session('s1', '2026-10-06', PEITO.exercises.map((p) => ({ exerciseId: p.exerciseId, sets: [pending(null, null)] })), 'd-peito')

describe('a Cardio in a Workout Session', () => {
  it('adds one with no minutes after the rows already there, and a second add does nothing', () => {
    const s = log(fromDay, [add])
    expect(s.cardio).toEqual({ done: false, minutes: null, at: PEITO.exercises.length })
    expect(log(s, [minutes(10), add]).cardio).toEqual({ done: false, minutes: 10, at: PEITO.exercises.length })
    expect(log(blank, [add]).cardio).toEqual({ done: false, minutes: null, at: 0 })
  })

  it('takes 0 and any whole number of minutes, and refuses a fraction or a negative', () => {
    const s = log(blank, [add, minutes(0)])
    expect(s.cardio?.minutes).toBe(0)
    expect(log(s, [minutes(600)]).cardio?.minutes).toBe(600)
    for (const m of [2.5, -1, 10000]) expect(refusal(s, minutes(m))).toBe('logged Cardio minutes are whole, 0 to 9999, or none')
  })

  it('marks it done as it stands, and only once it has minutes', () => {
    const empty = log(blank, [add])
    expect(log(empty, [markDone(true)])).toBe(empty)
    expect(log(empty, [markDone(false)])).toBe(empty)
    const s = log(empty, [minutes(20), markDone(true)])
    expect(log(s, [markDone(true)])).toBe(s)
    expect(s.cardio).toEqual({ done: true, minutes: 20, at: 0 })
    expect(log(s, [minutes(35)]).cardio).toEqual({ done: true, minutes: 35, at: 0 })
    expect(log(s, [markDone(false)]).cardio).toEqual({ done: false, minutes: 20, at: 0 })
  })

  it('clearing the minutes of a done Cardio makes it pending', () => {
    expect(log(blank, [add, minutes(20), markDone(true), minutes(null)]).cardio).toEqual({ done: false, minutes: null, at: 0 })
  })

  it('refuses minutes, a mark or a removal for a session with no Cardio', () => {
    for (const change of [minutes(20), markDone(true), remove]) expect(refusal(blank, change)).toBe('the session has a Cardio')
  })

  it('removes it, and the session reads as before', () => {
    expect(log(fromDay, [add, minutes(20), markDone(true), remove])).toEqual(fromDay)
  })

  it('moves up when an Exercise before it is removed', () => {
    const s = log(fromDay, [add, { type: 'removeSessionExercise', sessionId: S1, exerciseId: PEITO.exercises[0].exerciseId }])
    expect(s.cardio?.at).toBe(PEITO.exercises.length - 1)
  })

  it('an Exercise added later goes after it', () => {
    const s = log(blank, [add, { type: 'addSessionExercise', sessionId: S1, name: 'Supino', newExerciseId: ids.exercise('e1') }])
    expect(s.cardio?.at).toBe(0)
    expect(s.exercises).toHaveLength(1)
  })
})
