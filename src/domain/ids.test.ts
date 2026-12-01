import { describe, expect, it } from 'vitest'
import { isExerciseId, isGymId, isWorkoutBlockId, isWorkoutDayId, isWorkoutPlanId, isWorkoutSessionId, newId } from './ids.ts'

const GUARDS = [isExerciseId, isWorkoutPlanId, isWorkoutDayId, isWorkoutBlockId, isWorkoutSessionId, isGymId]

describe('ids', () => {
  it('takes any non-empty string as an id', () => {
    for (const is of GUARDS) expect(is('a')).toBe(true)
  })

  it('refuses an empty string or a value that is not a string', () => {
    for (const is of GUARDS) for (const v of ['', 1, null, undefined, {}]) expect(is(v)).toBe(false)
  })

  it('mints a fresh id each time, one its own guard takes', () => {
    const [a, b] = [newId(isExerciseId), newId(isExerciseId)]
    expect(isExerciseId(a)).toBe(true)
    expect(a).not.toBe(b)
  })
})
