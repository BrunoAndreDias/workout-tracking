import { describe, expect, it } from 'vitest'
import { countedCardioMinutes } from './sessionCardio.ts'
import type { WorkoutAction } from './workoutReducer.ts'
import { B, P, PUSH, S1, created, date, ids, run } from './workoutFixtures.ts'
import type { WorkoutState } from './workouts.ts'

const plan = { planId: P, blockId: B, dayId: PUSH.id }
const planCardio = (minutes: number): WorkoutAction[] => [{ type: 'addPlannedCardio', ...plan }, { type: 'setPlannedCardio', ...plan, minutes }]
const start = (dayId: typeof PUSH.id | null): WorkoutAction => ({ type: 'startSession', sessionId: S1, date: date('2026-10-06'), dayId, suggestions: [] })
const add: WorkoutAction = { type: 'addSessionCardio', sessionId: S1 }
const minutes = (m: number | null): WorkoutAction => ({ type: 'setSessionCardio', sessionId: S1, minutes: m })
const markDone = (done: boolean): WorkoutAction => ({ type: 'setSessionCardioDone', sessionId: S1, done })
const remove: WorkoutAction = { type: 'removeSessionCardio', sessionId: S1 }
const sessionOf = (s: WorkoutState) => s.sessions[0]

describe('a Cardio in a Workout Session', () => {
  it('a session started from a day with a Cardio gets it pending at the planned minutes, in the same place', () => {
    const s = run([...planCardio(25), start(PUSH.id)], created)
    expect(sessionOf(s).cardio).toEqual({ done: false, minutes: 25, at: PUSH.exercises.length })
  })

  it('a session started from a day without one gets none, and neither does a blank session', () => {
    expect(sessionOf(run([start(PUSH.id)], created))).not.toHaveProperty('cardio')
    expect(sessionOf(run([...planCardio(25), start(null)], created))).not.toHaveProperty('cardio')
  })

  it('adds one with no minutes after the rows already there, and a second add does nothing', () => {
    const s = run([start(PUSH.id), add], created)
    expect(sessionOf(s).cardio).toEqual({ done: false, minutes: null, at: PUSH.exercises.length })
    expect(run([minutes(10), add], s).sessions[0].cardio).toEqual({ done: false, minutes: 10, at: PUSH.exercises.length })
    expect(sessionOf(run([start(null), add], created)).cardio).toEqual({ done: false, minutes: null, at: 0 })
  })

  it('takes 0 and any whole number of minutes, and refuses a fraction or a negative', () => {
    const s = run([start(null), add, minutes(0)], created)
    expect(sessionOf(s).cardio?.minutes).toBe(0)
    expect(sessionOf(run([minutes(600)], s)).cardio?.minutes).toBe(600)
    expect(run([minutes(2.5), minutes(-1)], s)).toEqual(s)
  })

  it('marks it done as it stands, and only once it has minutes', () => {
    const blank = run([start(null), add], created)
    expect(run([markDone(true)], blank)).toEqual(blank)
    const s = run([minutes(20), markDone(true)], blank)
    expect(sessionOf(s).cardio).toEqual({ done: true, minutes: 20, at: 0 })
    expect(sessionOf(run([minutes(35)], s)).cardio).toEqual({ done: true, minutes: 35, at: 0 })
    expect(sessionOf(run([markDone(false)], s)).cardio).toEqual({ done: false, minutes: 20, at: 0 })
  })

  it('clearing the minutes of a done Cardio makes it pending', () => {
    const s = run([start(null), add, minutes(20), markDone(true), minutes(null)], created)
    expect(sessionOf(s).cardio).toEqual({ done: false, minutes: null, at: 0 })
  })

  it('removes it, and the session reads as before', () => {
    const before = run([start(PUSH.id)], created)
    const s = run([add, minutes(20), markDone(true), remove], before)
    expect(sessionOf(s)).toEqual(sessionOf(before))
  })

  it('moves up when an Exercise before it is removed', () => {
    const s = run([start(PUSH.id), add, { type: 'removeSessionExercise', sessionId: S1, exerciseId: PUSH.exercises[0].exerciseId }], created)
    expect(sessionOf(s).cardio?.at).toBe(PUSH.exercises.length - 1)
  })

  it('an Exercise added later goes after it', () => {
    const s = run([start(null), add, { type: 'addSessionExercise', sessionId: S1, name: 'Supino', newExerciseId: ids.exercise('e1') }], created)
    expect(sessionOf(s).cardio?.at).toBe(0)
    expect(sessionOf(s).exercises).toHaveLength(1)
  })

  it('editing the plan afterwards never changes the session’s Cardio, and logged minutes never change the plan', () => {
    const s = run([...planCardio(25), start(PUSH.id), minutes(40), markDone(true), { type: 'setPlannedCardio', ...plan, minutes: 50 }], created)
    expect(sessionOf(s).cardio).toEqual({ done: true, minutes: 40, at: PUSH.exercises.length })
    expect(s.plans[0].blocks[0].days[0].cardio?.minutes).toBe(50)
    expect(sessionOf(run([{ type: 'removePlannedCardio', ...plan }], s)).cardio?.minutes).toBe(40)
  })

  it('counts only when done at 1 minute or more', () => {
    const base = run([start(null), add], created)
    expect(countedCardioMinutes(sessionOf(base))).toBe(0)
    expect(countedCardioMinutes(sessionOf(run([minutes(30)], base)))).toBe(0)
    expect(countedCardioMinutes(sessionOf(run([minutes(0), markDone(true)], base)))).toBe(0)
    expect(countedCardioMinutes(sessionOf(run([minutes(1), markDone(true)], base)))).toBe(1)
    expect(countedCardioMinutes(sessionOf(run([start(null)], created)))).toBe(0)
  })
})
