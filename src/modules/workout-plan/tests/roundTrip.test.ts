import { describe, expect, it } from 'vitest'
import type { WorkoutPlanState } from '../../../domain/workouts.ts'
import { B, P, TODAY, date, ids } from '../../../domain/workoutFixtures.ts'
import { changePlans } from '../planChange.ts'
import type { PlanChange } from '../planChange.ts'
import { parseWorkoutPlans, plansToDoc } from '../plansDocument.ts'
import { BENCH, PUSH, created, run, storedPlans } from './planFixtures.ts'
import type { Plans } from './planFixtures.ts'

const readBack = (state: WorkoutPlanState) => {
  const { plans, activePlanId } = plansToDoc(state)
  return parseWorkoutPlans(JSON.parse(JSON.stringify(storedPlans(plans, activePlanId))))
}

const onlyPlans = ({ plans, activePlanId }: WorkoutPlanState): WorkoutPlanState => ({ plans, activePlanId })

const P2 = ids.plan('p2')
const B2 = ids.block('b2')
const B3 = ids.block('b3')
const where = { planId: P, blockId: B, dayId: PUSH.id }
const OTHER = PUSH.exercises[1].exerciseId

const rich = run(
  [
    { type: 'createPlan', planId: P2, blockId: B3, name: 'Volume', split: 'ul', today: TODAY },
    { type: 'activatePlan', planId: P },
    { type: 'addBlock', planId: P, blockId: B2, copyOf: B },
    { type: 'addPlannedCardio', ...where },
    { type: 'addPlannedExercise', ...where, name: 'Supino', role: 'secondary', newExerciseId: ids.exercise('e-supino'), today: TODAY },
  ],
  created,
)

const changes = {
  createPlan: [
    { type: 'createPlan', planId: ids.plan('p7'), blockId: ids.block('b7'), name: ' Nova ', split: 'ppf', today: TODAY },
    { type: 'createPlan', planId: P, blockId: ids.block('b7'), name: 'Nova', split: 'ul', today: TODAY },
    { type: 'createPlan', planId: ids.plan('p7'), blockId: B, name: 'Nova', split: 'ul', today: TODAY },
    { type: 'createPlan', planId: ids.plan('p7'), blockId: ids.block('b7'), name: ' ', split: 'ul', today: TODAY },
  ],
  renamePlan: [
    { type: 'renamePlan', planId: P, name: ' Outro ' },
    { type: 'renamePlan', planId: P, name: '' },
  ],
  deletePlan: [
    { type: 'deletePlan', planId: P },
    { type: 'deletePlan', planId: P2 },
  ],
  activatePlan: [
    { type: 'activatePlan', planId: P2 },
    { type: 'activatePlan', planId: ids.plan('p9') },
  ],
  addBlock: [
    { type: 'addBlock', planId: P, blockId: ids.block('b7'), copyOf: B },
    { type: 'addBlock', planId: P, blockId: B3, copyOf: B },
    { type: 'addBlock', planId: P, blockId: ids.block('b7'), copyOf: ids.block('b9') },
  ],
  renameBlock: [
    { type: 'renameBlock', planId: P, blockId: B, name: ' Base ' },
    { type: 'renameBlock', planId: P, blockId: B, name: ' ' },
  ],
  setBlockWeeks: [
    { type: 'setBlockWeeks', planId: P, blockId: B, weeks: 52 },
    { type: 'setBlockWeeks', planId: P, blockId: B, weeks: 53 },
  ],
  setBlockLight: [{ type: 'setBlockLight', planId: P, blockId: B, light: true }],
  removeBlock: [
    { type: 'removeBlock', planId: P, blockId: B },
    { type: 'removeBlock', planId: P2, blockId: B3 },
  ],
  setCycleStart: [
    { type: 'setCycleStart', planId: P, blockId: B, since: date('2026-10-05') },
    { type: 'setCycleStart', planId: P, blockId: B3, since: date('2026-10-05') },
  ],
  addPlannedExercise: [
    { type: 'addPlannedExercise', ...where, name: 'Remo novo', role: 'isolation', newExerciseId: ids.exercise('e-remo'), today: TODAY },
    { type: 'addPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, name: 'Flat Barbell Bench Press', role: 'main', newExerciseId: ids.exercise('e-x'), today: TODAY },
    { type: 'addPlannedExercise', ...where, name: 'Remo novo', role: 'isolation', newExerciseId: BENCH, today: TODAY },
  ],
  swapPlannedExercise: [
    { type: 'swapPlannedExercise', ...where, exerciseId: BENCH, name: 'Peito novo', newExerciseId: ids.exercise('e-peito'), today: TODAY },
    { type: 'swapPlannedExercise', ...where, exerciseId: OTHER, name: 'Flat Barbell Bench Press', newExerciseId: ids.exercise('e-x'), today: TODAY },
  ],
  setPlannedExercise: [
    { type: 'setPlannedExercise', ...where, planned: { ...PUSH.exercises[0], sets: 9999, reps: { min: 1, max: 9999 } } },
    { type: 'setPlannedExercise', ...where, planned: { ...PUSH.exercises[0], sets: 0 } },
  ],
  setExerciseRunWeeks: [
    { type: 'setExerciseRunWeeks', planId: P, blockId: B, exerciseId: BENCH, weeks: null },
    { type: 'setExerciseRunWeeks', planId: P, blockId: B, exerciseId: BENCH, weeks: 0 },
  ],
  swapExerciseRun: [
    { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: BENCH, name: 'Peito novo', newExerciseId: ids.exercise('e-peito'), today: TODAY },
    { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: BENCH, name: 'Supino', newExerciseId: ids.exercise('e-y'), today: TODAY },
  ],
  removePlannedExercise: [{ type: 'removePlannedExercise', ...where, exerciseId: BENCH }],
  addPlannedCardio: [{ type: 'addPlannedCardio', ...where }],
  setPlannedCardio: [
    { type: 'setPlannedCardio', ...where, minutes: 45 },
    { type: 'setPlannedCardio', ...where, minutes: 0 },
  ],
  removePlannedCardio: [{ type: 'removePlannedCardio', ...where }],
} satisfies { [T in PlanChange['type']]: Extract<PlanChange, { type: T }>[] }

const everyChange: PlanChange[] = Object.values(changes).flat()

describe('a plan change and the plans document', () => {
  it('reads back every fixture as it is', () => {
    for (const state of [created, rich]) expect(readBack(state)).toEqual(onlyPlans(state))
  })

  it.each([
    ['one plan', created],
    ['two plans, two blocks, a Cardio and an added Exercise', rich],
  ])('every kind of change to %s is either refused, leaving the plans as they were, or reads back as it is', (_, state: Plans) => {
    let accepted = 0
    for (const change of everyChange) {
      const result = changePlans(state, state.exercises, change)
      if (result.kind === 'refused') {
        expect(result.plans).toBe(state)
        continue
      }
      accepted++
      expect(readBack(result.plans), change.type).toEqual(onlyPlans(result.plans))
    }
    expect(accepted).toBeGreaterThan(everyChange.length / 2)
  })

  it('reads back a run of changes as it is after each one', () => {
    let state: Plans = rich
    for (const change of everyChange) {
      const result = changePlans(state, state.exercises, change)
      state = { ...result.plans, exercises: result.exercises }
      expect(readBack(result.plans), change.type).toEqual(onlyPlans(result.plans))
    }
  })
})
