import { describe, expect, it } from 'vitest'
import { ids, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { restAfter } from '../restTimer.ts'
import { BENCH, contextFor, CRUNCH, DAY, onDay, RAISE, seconds, threeSets, tick, workouts } from './restFixtures.ts'

const restOf = (exerciseId: ExerciseId, dayId: string | null, withPlan = true) => {
  const s = onDay([threeSets(exerciseId)], dayId)
  return seconds(restAfter(tick(exerciseId, 0), contextFor(s, { workouts: workouts(s, withPlan) })))
}

const keptRestOf = (exerciseId: ExerciseId, dayId: string | null, withPlan = true) => {
  const s = onDay([{ ...threeSets(exerciseId), planned: { role: 'abs', sets: 3, reps: { min: 10, max: 15 } } }], dayId)
  return seconds(restAfter(tick(exerciseId, 0), contextFor(s, { workouts: workouts(s, withPlan) })))
}

describe('the rest length comes from the Exercise’s Role', () => {
  it('rests by the Role the session Exercise kept at its start, though the plan day now gives it another or is gone', () => {
    expect(keptRestOf(SUPINO, DAY.id)).toBe(60)
    expect(keptRestOf(SUPINO, DAY.id, false)).toBe(60)
  })

  it('a session saved before it kept a Role rests by its Planned Exercise’s Role as the plan stands, over the starting Role', () => {
    expect(restOf(SUPINO, DAY.id)).toBe(180)
    expect(restOf(RAISE, DAY.id)).toBe(120)
  })

  it('a day that no longer exists falls back to the starting Role', () => {
    expect(restOf(SUPINO, DAY.id, false)).toBe(90)
    expect(restOf(RAISE, 'd-gone')).toBe(90)
  })

  it('an Exercise the plan day does not plan, swapped out or added by hand, rests by its starting Role', () => {
    expect(restOf(BENCH, DAY.id)).toBe(120)
    expect(restOf(CRUNCH, DAY.id)).toBe(60)
  })

  it('an Exercise added by hand to a session that kept its plan rests by its starting Role, though the day plans it now', () => {
    const s = { ...onDay([threeSets(SUPINO)], DAY.id), dayName: DAY.name }
    expect(seconds(restAfter(tick(SUPINO, 0), contextFor(s, { workouts: workouts(s, true) })))).toBe(90)
  })

  it('a free session rests by the starting Role: Abs for catalog core, Secundário for a catalog compound, Isolamento otherwise', () => {
    expect(restOf(CRUNCH, null)).toBe(60)
    expect(restOf(BENCH, null)).toBe(120)
    expect(restOf(RAISE, null)).toBe(90)
    expect(restOf(SUPINO, null)).toBe(90)
    expect(() => restOf(ids.exercise('ex-unknown'), null)).toThrow('Unknown Exercise ex-unknown')
  })

  it('takes each Role’s length from the lengths given', () => {
    const s = onDay([threeSets(SUPINO)])
    expect(seconds(restAfter(tick(SUPINO, 0), contextFor(s, { lengths: { main: 240, secondary: 120, isolation: 90, abs: 60 } })))).toBe(240)
  })
})
