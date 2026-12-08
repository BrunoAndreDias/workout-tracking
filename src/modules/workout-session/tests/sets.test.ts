import { describe, expect, it } from 'vitest'
import { done, pending, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import type { SessionChange, SetValues } from '../sessionChange.ts'
import { log, on, S1 } from './sessionFixtures.ts'

const start = on([{ exerciseId: SUPINO, sets: [pending(8, 60), pending(8, 60), pending(8, 60)] }])
const sets = (s: WorkoutSession) => s.exercises[0].sets
const tick = (index: number, isDone = true): SessionChange => ({ type: 'setSetDone', sessionId: S1, exerciseId: SUPINO, index, done: isDone })
const type = (index: number, set: SetValues): SessionChange => ({ type: 'setSet', sessionId: S1, exerciseId: SUPINO, index, set })

describe('logging sets', () => {
  it('one tap marks a set done as shown, again is the same, and un-marking keeps its values', () => {
    expect(sets(log(start, [tick(0), tick(0)]))).toEqual([done(8, 60), pending(8, 60), pending(8, 60)])
    expect(sets(log(start, [tick(0), tick(0, false)]))).toEqual(sets(start))
  })

  it('a set with no reps cannot be done', () => {
    expect(sets(log(start, [type(1, { kg: 60, reps: null, rir: null }), tick(1)]))[1]).toEqual(pending(null, 60))
  })

  it('editing kg or reps never marks a set done, and keeps a done one done while it has reps', () => {
    const s = log(start, [type(0, { kg: 62.5, reps: 7, rir: null }), tick(1), type(1, { kg: 60, reps: 9, rir: null })])
    expect(sets(s).slice(0, 2)).toEqual([pending(7, 62.5), done(9, 60)])
    expect(sets(log(s, [type(1, { kg: 60, reps: null, rir: null })]))[1]).toEqual(pending(null, 60))
  })

  it('a new RIR fills the next pending set that has none', () => {
    const s = log(start, [tick(0), type(0, { kg: 60, reps: 8, rir: 2 }), type(1, { kg: 60, reps: 8, rir: 1 })])
    expect(sets(s)).toEqual([done(8, 60, 2), pending(8, 60, 1), pending(8, 60, 1)])
  })

  it('a new set copies the last one, pending', () => {
    expect(sets(log(start, [tick(2), { type: 'addSet', sessionId: S1, exerciseId: SUPINO }])).at(-1)).toEqual(pending(8, 60))
  })

  it('removing a set removes only that one', () => {
    const s = log(start, [type(0, { kg: 50, reps: 10, rir: null }), type(2, { kg: 70, reps: 6, rir: null }), { type: 'removeSet', sessionId: S1, exerciseId: SUPINO, index: 1 }])
    expect(sets(s)).toEqual([pending(10, 50), pending(6, 70)])
  })

  it('editing a set keeps the target and its saved reason', () => {
    const reason = 'Última: 60 kg × 7 · alvo 2. Faz 8 com 60 kg.'
    const aimed = on([{ exerciseId: SUPINO, sets: [pending(8, 60)], target: { kg: 60, reps: 8, rir: 2 }, reason }])
    expect(log(aimed, [type(0, { kg: 70, reps: 3, rir: null })]).exercises[0]).toMatchObject({ target: { kg: 60, reps: 8, rir: 2 }, reason })
  })
})

describe('a set refuses what the store would not read', () => {
  const one = on([{ exerciseId: SUPINO, sets: [pending(8, 60)] }])
  const typed = (set: SetValues) => log(one, [{ type: 'setSet', sessionId: S1, exerciseId: SUPINO, index: 0, set }])

  it('takes kg 0 to 9999, reps 0 to 9999 and RIR 0 to 10, each or none', () => {
    expect(sets(typed({ kg: 9999, reps: 9999, rir: 10 }))[0]).toEqual(pending(9999, 9999, 10))
    expect(sets(typed({ kg: null, reps: null, rir: null }))[0]).toEqual(pending(null, null))
  })

  it('refuses kg below 0, above 9999 or not finite', () => {
    for (const kg of [-1, 10000, Number.NaN, Number.POSITIVE_INFINITY]) expect(typed({ kg, reps: 8, rir: null })).toBe(one)
  })

  it('refuses reps below 0, above 9999 or not whole', () => {
    for (const reps of [-1, 10000, 7.5]) expect(typed({ kg: 60, reps, rir: null })).toBe(one)
  })

  it('refuses a RIR below 0, above 10 or not whole', () => {
    for (const rir of [-1, 11, 1.5]) expect(typed({ kg: 60, reps: 8, rir })).toBe(one)
  })
})
