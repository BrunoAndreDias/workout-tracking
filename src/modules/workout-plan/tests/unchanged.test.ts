import { describe, expect, it } from 'vitest'
import { B, date, ids, P, TODAY } from '../../../domain/workoutFixtures.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { changePlans } from '../planChange.ts'
import type { PlanChange } from '../planChange.ts'
import { plansAfter } from '../plansAfter.ts'
import { BENCH, UPPER, created, day } from './planFixtures.ts'

const P2 = ids.plan('p2')
const B2 = ids.block('b2')
const LOWER = day(created, 1)

const before = plansAfter(
  [
    { type: 'createPlan', planId: P2, blockId: ids.block('b3'), name: 'Outro', split: 'ul', today: TODAY },
    { type: 'activatePlan', planId: P },
    { type: 'addBlock', planId: P, blockId: B2, copyOf: B },
    { type: 'setCycleStart', planId: P, blockId: B, since: date('2026-10-05') },
    { type: 'addPlannedCardio', planId: P, blockId: B, dayId: UPPER.id },
    { type: 'joinPlannedSuperset', planId: P, blockId: B, dayId: UPPER.id, exerciseId: BENCH },
  ],
  created,
)

const run = expectPresent(before.plans[0].blocks[0].runs.find((r) => r.weeks !== null))
const KEPT_ON = date('2026-10-12')
const EARLY = date('2026-11-09')
const state = plansAfter(
  [
    { type: 'keepExerciseRun', planId: P, blockId: B, exerciseId: run.exerciseId, today: KEPT_ON },
    { type: 'startEarlyLightWeek', planId: P, from: EARLY, exerciseIds: null },
  ],
  before,
)
const planned = expectPresent(day(state).exercises.find((e) => e.exerciseId === BENCH))
const at = { planId: P, blockId: B, dayId: UPPER.id }
const block = { planId: P, blockId: B }

const SUPINO = ids.exercise('e-supino')

const cases: { readonly [T in PlanChange['type']]: { readonly sameValue: Extract<PlanChange, { type: T }> | null; readonly changes: Extract<PlanChange, { type: T }> } } = {
  createPlan: { sameValue: null, changes: { type: 'createPlan', planId: ids.plan('p3'), blockId: ids.block('b4'), name: 'Terceiro', split: 'ulf', today: TODAY } },
  renamePlan: { sameValue: { type: 'renamePlan', planId: P, name: ' Força ' }, changes: { type: 'renamePlan', planId: P, name: 'Hipertrofia' } },
  deletePlan: { sameValue: null, changes: { type: 'deletePlan', planId: P2 } },
  activatePlan: { sameValue: { type: 'activatePlan', planId: P }, changes: { type: 'activatePlan', planId: P2 } },
  addBlock: { sameValue: null, changes: { type: 'addBlock', planId: P, blockId: ids.block('b5'), copyOf: B } },
  renameBlock: { sameValue: { type: 'renameBlock', planId: P, blockId: B, name: ' Bloco A ' }, changes: { type: 'renameBlock', ...block, name: 'Base' } },
  setBlockWeeks: { sameValue: { type: 'setBlockWeeks', ...block, weeks: 12 }, changes: { type: 'setBlockWeeks', ...block, weeks: 6 } },
  setBlockLightEvery: { sameValue: { type: 'setBlockLightEvery', ...block, lightEvery: 6 }, changes: { type: 'setBlockLightEvery', ...block, lightEvery: null } },
  removeBlock: { sameValue: null, changes: { type: 'removeBlock', planId: P, blockId: B2 } },
  setCycleStart: { sameValue: { type: 'setCycleStart', ...block, since: date('2026-10-05') }, changes: { type: 'setCycleStart', ...block, since: date('2026-10-12') } },
  addPlannedExercise: { sameValue: null, changes: { type: 'addPlannedExercise', ...at, name: 'Supino', newExerciseId: SUPINO, today: TODAY } },
  swapPlannedExercise: {
    sameValue: { type: 'swapPlannedExercise', ...at, exerciseId: BENCH, name: 'Flat Barbell Bench Press', newExerciseId: SUPINO, today: TODAY },
    changes: { type: 'swapPlannedExercise', ...at, exerciseId: BENCH, name: 'Supino', newExerciseId: SUPINO, today: TODAY },
  },
  setPlannedExercise: {
    sameValue: { type: 'setPlannedExercise', ...at, planned: { ...planned, reps: { ...planned.reps } } },
    changes: { type: 'setPlannedExercise', ...at, planned: { ...planned, sets: planned.sets + 1 } },
  },
  setExerciseRunWeeks: {
    sameValue: { type: 'setExerciseRunWeeks', ...block, exerciseId: run.exerciseId, weeks: run.weeks },
    changes: { type: 'setExerciseRunWeeks', ...block, exerciseId: run.exerciseId, weeks: 10 },
  },
  keepExerciseRun: {
    sameValue: { type: 'keepExerciseRun', ...block, exerciseId: run.exerciseId, today: KEPT_ON },
    changes: { type: 'keepExerciseRun', ...block, exerciseId: run.exerciseId, today: TODAY },
  },
  startEarlyLightWeek: {
    sameValue: { type: 'startEarlyLightWeek', planId: P, from: EARLY, exerciseIds: null },
    changes: { type: 'startEarlyLightWeek', planId: P, from: EARLY, exerciseIds: [BENCH] },
  },
  cancelEarlyLightWeek: {
    sameValue: { type: 'cancelEarlyLightWeek', planId: P, from: date('2026-11-16') },
    changes: { type: 'cancelEarlyLightWeek', planId: P, from: EARLY },
  },
  swapExerciseRun: { sameValue: null, changes: { type: 'swapExerciseRun', ...block, exerciseId: run.exerciseId, name: 'Supino', newExerciseId: SUPINO, today: TODAY } },
  removePlannedExercise: {
    sameValue: { type: 'removePlannedExercise', ...at, exerciseId: ids.exercise('not-in-this-day') },
    changes: { type: 'removePlannedExercise', ...at, exerciseId: BENCH },
  },
  joinPlannedSuperset: {
    sameValue: { type: 'joinPlannedSuperset', ...at, exerciseId: BENCH },
    changes: { type: 'joinPlannedSuperset', ...at, exerciseId: UPPER.exercises[1].exerciseId },
  },
  leavePlannedSuperset: {
    sameValue: { type: 'leavePlannedSuperset', ...at, exerciseId: UPPER.exercises[3].exerciseId },
    changes: { type: 'leavePlannedSuperset', ...at, exerciseId: BENCH },
  },
  addPlannedCardio: { sameValue: { type: 'addPlannedCardio', ...at }, changes: { type: 'addPlannedCardio', ...block, dayId: LOWER.id } },
  setPlannedCardio: { sameValue: { type: 'setPlannedCardio', ...at, minutes: 30 }, changes: { type: 'setPlannedCardio', ...at, minutes: 45 } },
  removePlannedCardio: { sameValue: { type: 'removePlannedCardio', ...block, dayId: LOWER.id }, changes: { type: 'removePlannedCardio', ...at } },
}

describe('a plan change that keeps the current value', () => {
  it.each(Object.entries(cases).flatMap(([type, c]) => (c.sameValue ? [[type, c.sameValue] as const] : [])))('%s comes back unchanged', (_type, change) => {
    expect(changePlans(state, change)).toEqual({ kind: 'unchanged' })
  })

  it.each(Object.entries(cases))('%s still comes back accepted when it changes something', (_type, c) => {
    expect(changePlans(state, c.changes).kind).toBe('accepted')
  })

  it('keeps every plan, block and day the change did not touch as the same object', () => {
    const next = changePlans(state, cases.setBlockWeeks.changes)
    if (next.kind !== 'accepted') throw new Error('expected accepted')
    expect(next.state.plans[1]).toBe(state.plans[1])
    expect(next.state.plans[0].blocks[1]).toBe(state.plans[0].blocks[1])
    expect(next.state.exercises).toBe(state.exercises)
  })
})
