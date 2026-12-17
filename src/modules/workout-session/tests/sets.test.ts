import { describe, expect, it } from 'vitest'
import { done, pending, REMO, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import type { SessionChange } from '../sessionChange.ts'
import { log, on, refusal, S1 } from './sessionFixtures.ts'

const start = on([{ exerciseId: SUPINO, sets: [pending(8, 60), pending(8, 60), pending(8, 60)] }])
const sets = (s: WorkoutSession) => s.exercises[0].sets
const at = { sessionId: S1, exerciseId: SUPINO }
const tick = (index: number, isDone = true): SessionChange => ({ type: 'setSetDone', ...at, index, done: isDone })
const kg = (index: number, value: number | null): SessionChange => ({ type: 'setSetKg', ...at, index, kg: value })
const reps = (index: number, value: number | null): SessionChange => ({ type: 'setSetReps', ...at, index, reps: value })
const chip = (index: number, rir: number | null): SessionChange => ({ type: 'setSetRir', ...at, index, rir })
const exerciseRir = (rir: number | null): SessionChange => ({ type: 'setExerciseRir', ...at, rir })

describe('logging sets', () => {
  it('one tap marks a set done as shown, again is the same, and un-marking keeps its values', () => {
    expect(sets(log(start, [tick(0), tick(0)]))).toEqual([done(8, 60), pending(8, 60), pending(8, 60)])
    expect(sets(log(start, [tick(0), tick(0, false)]))).toEqual(sets(start))
  })

  it('a set with no reps cannot be done', () => {
    expect(sets(log(start, [reps(1, null), tick(1)]))[1]).toEqual(pending(null, 60))
  })

  it('a kg change leaves the reps and RIR alone', () => {
    expect(sets(log(start, [chip(0, 2), kg(0, 62.5)]))[0]).toEqual(pending(8, 62.5, 2))
    expect(sets(log(start, [kg(0, null)]))[0]).toEqual(pending(8, null))
  })

  it('a reps change leaves the kg and RIR alone', () => {
    expect(sets(log(start, [chip(0, 2), reps(0, 6)]))[0]).toEqual(pending(6, 60, 2))
  })

  it('typing kg or reps carries on to the untouched pending sets after it, and stops at a set already changed or done', () => {
    const empty = on([{ exerciseId: SUPINO, sets: [pending(null, null), pending(null, null), pending(null, null)] }])
    expect(sets(log(empty, [kg(0, 70), reps(0, 6)]))).toEqual([pending(6, 70), pending(6, 70), pending(6, 70)])
    expect(sets(log(empty, [kg(1, 70)]))).toEqual([pending(null, null), pending(null, 70), pending(null, 70)])
    expect(sets(log(empty, [kg(1, 65), kg(0, 70)]))).toEqual([pending(null, 70), pending(null, 65), pending(null, 65)])
    expect(sets(log(start, [tick(1), reps(0, 6)]))).toEqual([pending(6, 60), done(8, 60), pending(6, 60)])
  })

  it('keeps kg to two decimals', () => {
    expect(sets(log(start, [kg(0, 61.257)]))[0]).toEqual(pending(8, 61.26))
  })

  it('editing kg or reps never marks a set done, and keeps a done one done while it has reps', () => {
    const s = log(start, [kg(0, 62.5), reps(0, 7), tick(1), kg(1, 65), reps(1, 9)])
    expect(sets(s).slice(0, 2)).toEqual([pending(7, 62.5), done(9, 65)])
  })

  it('clearing the reps of a done set makes it pending', () => {
    expect(sets(log(start, [tick(1), reps(1, null)]))[1]).toEqual(pending(null, 60))
  })

  it('a set’s own RIR is set on that set only, done or pending, and dropping it leaves none of its own', () => {
    expect(sets(log(start, [chip(0, 2)]))).toEqual([pending(8, 60, 2), pending(8, 60), pending(8, 60)])
    expect(sets(log(start, [tick(1), chip(1, 0), chip(0, 3)]))).toEqual([pending(8, 60, 3), done(8, 60, 0), pending(8, 60)])
    expect(sets(log(start, [chip(1, 2), chip(1, null)]))).toEqual(sets(start))
  })

  it('setting the RIR a set already has, or dropping one it lacks, changes nothing', () => {
    const own = log(start, [chip(0, 2)])
    expect(log(own, [chip(0, 2)])).toBe(own)
    expect(log(start, [chip(0, null)])).toBe(start)
  })

  it('the Exercise RIR is held once on the Exercise, leaving every set’s own RIR alone', () => {
    const s = log(start, [tick(0), chip(2, 0), exerciseRir(2)])
    expect(s.exercises[0].rir).toBe(2)
    expect(sets(s)).toEqual([done(8, 60), pending(8, 60), pending(8, 60, 0)])
  })

  it('clearing the Exercise RIR leaves it out and keeps each set’s own RIR', () => {
    const s = log(start, [chip(2, 0), exerciseRir(2), exerciseRir(null)])
    expect(s.exercises[0]).not.toHaveProperty('rir')
    expect(sets(s)[2]).toEqual(pending(8, 60, 0))
    expect(log(start, [exerciseRir(null)])).toBe(start)
  })

  it('a new set copies the last one’s kg and reps, pending, with no RIR of its own', () => {
    expect(sets(log(start, [chip(2, 1), tick(2), { type: 'addSet', ...at }])).at(-1)).toEqual(pending(8, 60))
  })

  it('removing a set removes only that one', () => {
    const s = log(start, [kg(0, 50), reps(0, 10), kg(2, 70), reps(2, 6), { type: 'removeSet', ...at, index: 1 }])
    expect(sets(s)).toEqual([pending(10, 50), pending(6, 70)])
  })

  it('refuses a change to a set that is not there', () => {
    const removeMissing: SessionChange = { type: 'removeSet', ...at, index: 3 }
    for (const change of [kg(3, 60), kg(-1, 60), reps(3, 8), chip(3, 2), tick(3), tick(3, false), removeMissing]) expect(refusal(start, change)).toBe('the set is in its Exercise')
  })

  it('refuses a set change to an Exercise the session does not have', () => {
    const elsewhere = { sessionId: S1, exerciseId: REMO }
    const changes: SessionChange[] = [{ type: 'addSet', ...elsewhere }, { type: 'setSetKg', ...elsewhere, index: 0, kg: 60 }, { type: 'removeSet', ...elsewhere, index: 0 }, { type: 'setExerciseRir', ...elsewhere, rir: 2 }]
    for (const change of changes) expect(refusal(start, change)).toBe('the Exercise is in the session')
  })

  it('setting the kg or reps a set already has changes nothing, whether the set is done or pending', () => {
    const ticked = log(start, [tick(0)])
    for (const from of [start, ticked]) {
      for (const change of [kg(0, 60), kg(0, 60.001), reps(0, 8)]) expect(log(from, [change])).toBe(from)
    }
    const noKg = log(start, [kg(0, null)])
    expect(log(noKg, [kg(0, null)])).toBe(noKg)
    const noReps = log(start, [reps(0, null)])
    expect(log(noReps, [reps(0, null)])).toBe(noReps)
  })

  it('a tick that cannot land, or a mark the set already has, changes nothing', () => {
    const noReps = log(start, [reps(0, null)])
    for (const change of [tick(0), tick(1, false)]) expect(log(noReps, [change])).toBe(noReps)
  })

  it('editing a set keeps the target and its saved reason', () => {
    const reason = 'Última: 60 kg × 7 · alvo 2. Faz 8 com 60 kg.'
    const aimed = on([{ exerciseId: SUPINO, sets: [pending(8, 60)], target: { kg: 60, reps: 8, rir: 2 }, reason }])
    expect(log(aimed, [kg(0, 70), reps(0, 3)]).exercises[0]).toMatchObject({ target: { kg: 60, reps: 8, rir: 2 }, reason })
  })
})

describe('a set refuses what the store would not read', () => {
  const one = on([{ exerciseId: SUPINO, sets: [pending(8, 60)] }])

  it('takes kg 0 to 9999, reps 0 to 9999 and RIR 0 to 10', () => {
    expect(sets(log(one, [kg(0, 9999), reps(0, 9999), chip(0, 10)]))[0]).toEqual(pending(9999, 9999, 10))
    expect(sets(log(one, [kg(0, 0), reps(0, 0), chip(0, 0)]))[0]).toEqual(pending(0, 0, 0))
  })

  it('refuses kg below 0, above 9999 or not finite', () => {
    for (const value of [-1, 10000, Number.NaN, Number.POSITIVE_INFINITY]) expect(refusal(one, kg(0, value))).toBe('kg are 0 to 9999, or none')
  })

  it('refuses reps below 0, above 9999 or not whole', () => {
    for (const value of [-1, 10000, 7.5]) expect(refusal(one, reps(0, value))).toBe('reps are whole, 0 to 9999, or none')
  })

  it('refuses a RIR below 0, above 10 or not whole, on a set or on the Exercise', () => {
    for (const rir of [-1, 11, 1.5]) expect(refusal(one, chip(0, rir))).toBe('RIR is whole, 0 to 10')
    for (const rir of [-1, 11, 1.5]) expect(refusal(one, { type: 'setExerciseRir', sessionId: S1, exerciseId: SUPINO, rir })).toBe('RIR is whole, 0 to 10')
  })

  it('names the missing set before the bad value, for kg, reps and RIR alike', () => {
    for (const change of [kg(3, -1), reps(3, -1), chip(3, -1)]) expect(refusal(one, change)).toBe('the set is in its Exercise')
  })

  it('refuses kg that round up past 9999', () => {
    expect(refusal(one, kg(0, 9999.996))).toBe('kg are 0 to 9999, or none')
  })
})
