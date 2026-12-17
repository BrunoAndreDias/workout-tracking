import { describe, expect, it } from 'vitest'
import type { PlannedExercise } from '../../../domain/workouts.ts'
import { changePlans } from '../planChange.ts'
import type { PlanChange } from '../planChange.ts'
import { P, B, TODAY, ids } from '../../../domain/workoutFixtures.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { withPlan } from '../../../domain/splits.ts'
import { BENCH, UPPER, created } from './planFixtures.ts'
import { plansAfter } from '../plansAfter.ts'
import type { PlansAndExercises } from '../planChange.ts'

const second: PlanChange = { type: 'createPlan', planId: ids.plan('p2'), blockId: ids.block('b2'), name: 'Outro', split: 'ul', layout: 'varied', today: TODAY }
const two = plansAfter([second], created)
const OTHER = UPPER.exercises[1].exerciseId
const BENCH_NAME = expectPresent(created.exercises.find((e) => e.id === BENCH)).name
const where = { planId: P, blockId: B, dayId: UPPER.id }

function expectRefused(state: PlansAndExercises, change: PlanChange, rule: string) {
  expect(changePlans(state, change)).toEqual({ kind: 'refused', reason: { change: change.type, rule } })
}

describe('a plan change refuses a new id already taken, and says why', () => {
  it('a plan whose plan id or block id another plan holds', () => {
    expectRefused(two, { ...second, blockId: ids.block('b3') }, 'plan ids are unique')
    expectRefused(two, { ...second, planId: ids.plan('p3'), blockId: B }, 'block ids are unique')
  })

  it('a plan whose template would mint an Exercise id already taken', () => {
    const planted: PlansAndExercises = { plans: [], activePlanId: null, exercises: [{ id: BENCH, name: 'Outro nome' }] }
    expectRefused(planted, { type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', layout: 'varied', today: TODAY }, 'a new Exercise id is not taken')
  })

  it('a block whose id any plan holds', () => {
    expectRefused(two, { type: 'addBlock', planId: P, blockId: B, copyOf: B }, 'block ids are unique')
    expectRefused(two, { type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B }, 'block ids are unique')
  })

  it('a new Exercise whose id is taken, wherever one is named', () => {
    const name = 'Exercício novo'
    expectRefused(created, { type: 'addPlannedExercise', ...where, name, newExerciseId: BENCH, today: TODAY }, 'a new Exercise id is not taken')
    expectRefused(created, { type: 'swapPlannedExercise', ...where, exerciseId: BENCH, name, newExerciseId: OTHER, today: TODAY }, 'a new Exercise id is not taken')
    expectRefused(created, { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: BENCH, name, newExerciseId: OTHER, today: TODAY }, 'a new Exercise id is not taken')
  })
})

describe('a plan change whose plans would not read is refused with the rule it broke', () => {
  const plan = (edit: Partial<PlannedExercise>): PlanChange => ({ type: 'setPlannedExercise', ...where, planned: { ...UPPER.exercises[0], ...edit } })

  it('a Planned Exercise’s sets below 1, above 9999 or not whole', () => {
    for (const sets of [0, 10000, 2.5]) expectRefused(created, plan({ sets }), 'sets are whole, 1 to 9999')
  })

  it('a rep range below 1, above 9999, upside down or not whole', () => {
    for (const reps of [
      { min: 0, max: 8 },
      { min: 8, max: 10000 },
      { min: 8, max: 6 },
      { min: 6.5, max: 8 },
    ])
      expectRefused(created, plan({ reps }), 'a rep range is whole, 1 to 9999, its minimum not above its maximum')
  })

  it('a blank plan or block name', () => {
    expectRefused(created, { ...second, name: ' \t ' }, 'names are not blank')
    expectRefused(created, { type: 'renamePlan', planId: P, name: '  ' }, 'names are not blank')
    expectRefused(created, { type: 'renameBlock', planId: P, blockId: B, name: '' }, 'names are not blank')
    expectRefused(created, { type: 'addPlannedExercise', ...where, name: '  ', newExerciseId: ids.exercise('e-new'), today: TODAY }, 'names are not blank')
  })

  it('a block length or Exercise Run length out of range', () => {
    for (const weeks of [0, 53, 2.5]) expectRefused(created, { type: 'setBlockWeeks', planId: P, blockId: B, weeks }, 'block weeks are whole, 1 to 52')
    for (const weeks of [0, 53, 2.5]) expectRefused(created, { type: 'setExerciseRunWeeks', planId: P, blockId: B, exerciseId: BENCH, weeks }, 'run weeks are whole, 1 to 52, or none')
  })

  it('a planned Cardio of 0 or part minutes', () => {
    const withCardio = plansAfter([{ type: 'addPlannedCardio', ...where }], created)
    for (const minutes of [0, 2.5]) expectRefused(withCardio, { type: 'setPlannedCardio', ...where, minutes }, 'Cardio minutes are whole, 1 or more')
  })

  it('an Exercise added or swapped into a day that already plans it', () => {
    const newExerciseId = ids.exercise('e-new')
    expectRefused(created, { type: 'addPlannedExercise', ...where, name: BENCH_NAME, newExerciseId, today: TODAY }, 'an Exercise appears at most once in a day')
    expectRefused(created, { type: 'swapPlannedExercise', ...where, exerciseId: OTHER, name: BENCH_NAME, newExerciseId, today: TODAY }, 'an Exercise appears at most once in a day')
  })

  it('activating a plan that does not exist', () => {
    expectRefused(created, { type: 'activatePlan', planId: ids.plan('p9') }, 'the active plan exists, or is none when there are no plans')
  })

  it('a cycle start on a block of another plan', () => {
    expectRefused(two, { type: 'setCycleStart', planId: P, blockId: ids.block('b2'), since: TODAY }, 'a cycle start names a block of its plan')
  })

  it('removing a plan’s only block', () => {
    expectRefused(created, { type: 'removeBlock', planId: P, blockId: B }, 'a plan has at least one block')
  })

  it('any change to plans holding a planned Exercise with no Exercise Run (#353)', () => {
    const plan = withPlan(created.plans[0], (p) => ({ ...p, blocks: [{ ...p.blocks[0], runs: p.blocks[0].runs.filter((r) => r.exerciseId !== BENCH) }] }))
    const broken: PlansAndExercises = { ...created, plans: [plan] }
    expectRefused(broken, { type: 'setBlockLightEvery', planId: P, blockId: B, lightEvery: 1 }, 'each block’s Exercise Runs match its Planned Exercises')
  })
})
