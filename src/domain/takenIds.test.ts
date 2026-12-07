import { describe, expect, it } from 'vitest'
import { emptyWorkouts } from './workouts.ts'
import type { WorkoutState } from './workouts.ts'
import type { WorkoutAction } from './workoutReducer.ts'
import { date, run, P, B, S1, TODAY, created, PUSH, BENCH, ids } from './workoutFixtures.ts'

const second: WorkoutAction = { type: 'createPlan', planId: ids.plan('p2'), blockId: ids.block('b2'), name: 'Outro', split: 'ul', today: TODAY }
const two = run([second], created)
const OTHER = PUSH.exercises[1].exerciseId
const started = run([{ type: 'startSession', sessionId: S1, date: date('2026-10-06'), dayId: null, suggestions: [] }], created)

describe('the reducer refuses a new id already taken', () => {
  it('a plan whose plan id or block id another plan holds', () => {
    expect(run([{ ...second, blockId: ids.block('b3') }], two)).toBe(two)
    expect(run([{ ...second, planId: ids.plan('p3'), blockId: B }], two)).toBe(two)
  })

  it('a plan whose template would mint an Exercise id already taken', () => {
    const planted: WorkoutState = { ...emptyWorkouts(), exercises: [{ id: BENCH, name: 'Outro nome' }] }
    expect(run([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ppf', today: TODAY }], planted)).toBe(planted)
  })

  it('a block whose id any plan holds', () => {
    expect(run([{ type: 'addBlock', planId: P, blockId: B, copyOf: B }], two)).toBe(two)
    expect(run([{ type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B }], two)).toBe(two)
  })

  it('a session whose id is taken', () => {
    expect(run([{ type: 'startSession', sessionId: S1, date: date('2026-10-07'), dayId: null, suggestions: [] }], started)).toBe(started)
  })

  it('a new Exercise whose id is taken, wherever one is named', () => {
    const name = 'Exercício novo'
    const where = { planId: P, blockId: B, dayId: PUSH.id }
    expect(run([{ type: 'addPlannedExercise', ...where, name, role: 'isolation', newExerciseId: BENCH, today: TODAY }], created)).toBe(created)
    expect(run([{ type: 'swapPlannedExercise', ...where, exerciseId: BENCH, name, newExerciseId: OTHER, today: TODAY }], created)).toBe(created)
    expect(run([{ type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: BENCH, name, newExerciseId: OTHER, today: TODAY }], created)).toBe(created)
    expect(run([{ type: 'addSessionExercise', sessionId: S1, name, newExerciseId: BENCH }], started)).toBe(started)
  })
})
