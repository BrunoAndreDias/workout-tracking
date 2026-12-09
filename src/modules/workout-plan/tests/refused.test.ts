import { describe, expect, it } from 'vitest'
import type { PlannedExercise } from '../../../domain/workouts.ts'
import type { PlanChange } from '../planChange.ts'
import { P, B, TODAY, ids } from '../../../domain/workoutFixtures.ts'
import { BENCH, PUSH, created, day, run } from './planFixtures.ts'
import type { Plans } from './planFixtures.ts'

const second: PlanChange = { type: 'createPlan', planId: ids.plan('p2'), blockId: ids.block('b2'), name: 'Outro', split: 'ul', today: TODAY }
const two = run([second], created)
const OTHER = PUSH.exercises[1].exerciseId

describe('a plan change refuses a new id already taken', () => {
  it('a plan whose plan id or block id another plan holds', () => {
    expect(run([{ ...second, blockId: ids.block('b3') }], two)).toBe(two)
    expect(run([{ ...second, planId: ids.plan('p3'), blockId: B }], two)).toBe(two)
  })

  it('a plan whose template would mint an Exercise id already taken', () => {
    const planted: Plans = { plans: [], activePlanId: null, exercises: [{ id: BENCH, name: 'Outro nome' }] }
    expect(run([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ppf', today: TODAY }], planted)).toBe(planted)
  })

  it('a block whose id any plan holds', () => {
    expect(run([{ type: 'addBlock', planId: P, blockId: B, copyOf: B }], two)).toBe(two)
    expect(run([{ type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B }], two)).toBe(two)
  })


  it('a new Exercise whose id is taken, wherever one is named', () => {
    const name = 'Exercício novo'
    const where = { planId: P, blockId: B, dayId: PUSH.id }
    expect(run([{ type: 'addPlannedExercise', ...where, name, role: 'isolation', newExerciseId: BENCH, today: TODAY }], created)).toBe(created)
    expect(run([{ type: 'swapPlannedExercise', ...where, exerciseId: BENCH, name, newExerciseId: OTHER, today: TODAY }], created)).toBe(created)
    expect(run([{ type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: BENCH, name, newExerciseId: OTHER, today: TODAY }], created)).toBe(created)
  })
})

describe('the plan reducer refuses what the store would not read', () => {
  const plan = (edit: Partial<PlannedExercise>) => run([{ type: 'setPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, planned: { ...PUSH.exercises[0], ...edit } }], created)

  it('takes 1 to 9999 sets and a rep range inside 1 to 9999', () => {
    expect(day(plan({ sets: 9999, reps: { min: 1, max: 9999 } })).exercises[0]).toMatchObject({ sets: 9999, reps: { min: 1, max: 9999 } })
  })

  it('refuses a Planned Exercise’s sets below 1, above 9999 or not whole', () => {
    for (const sets of [0, 10000, 2.5]) expect(plan({ sets })).toBe(created)
  })

  it('refuses a rep range below 1, above 9999, upside down or not whole', () => {
    for (const reps of [
      { min: 0, max: 8 },
      { min: 8, max: 10000 },
      { min: 8, max: 6 },
      { min: 6.5, max: 8 },
    ])
      expect(plan({ reps })).toBe(created)
  })
})
