import { describe, expect, it } from 'vitest'
import { date, P, B, TODAY, ids } from '../../../domain/workoutFixtures.ts'
import { BENCH, created } from './planFixtures.ts'
import { plansAfter } from '../plansAfter.ts'

const MONDAY = date('2026-11-09')
const NEXT = date('2026-11-16')

const early = (state: typeof created) => state.plans[0].earlyLight

const sharedExercise = () => {
  const [upper, , full] = created.plans[0].blocks[0].days
  const shared = upper?.exercises.map((p) => p.exerciseId).find((id) => full?.exercises.some((p) => p.exerciseId === id))
  if (shared === undefined) throw new Error('the template shares no Exercise between two days')
  return shared
}

describe('an early light week on the plan', () => {
  it('is stored by the Monday it starts from, kept in order, and replaced by one from the same Monday', () => {
    const state = plansAfter(
      [
        { type: 'startEarlyLightWeek', planId: P, from: NEXT, exerciseIds: [BENCH] },
        { type: 'startEarlyLightWeek', planId: P, from: MONDAY, exerciseIds: null },
        { type: 'startEarlyLightWeek', planId: P, from: NEXT, exerciseIds: null },
      ],
      created,
    )
    expect(early(state)).toEqual([{ from: MONDAY, exerciseIds: null }, { from: NEXT, exerciseIds: null }])
  })

  it('is cancelled by its Monday, and the plan then has none', () => {
    const started = plansAfter([{ type: 'startEarlyLightWeek', planId: P, from: MONDAY, exerciseIds: null }], created)
    const cancelled = plansAfter([{ type: 'cancelEarlyLightWeek', planId: P, from: MONDAY }], started)
    expect(early(cancelled)).toEqual([])
  })

  it('is refused from a day that is not a Monday, and with no Exercise named', () => {
    expect(() => plansAfter([{ type: 'startEarlyLightWeek', planId: P, from: date('2026-11-10'), exerciseIds: null }], created)).toThrow('Monday')
    expect(() => plansAfter([{ type: 'startEarlyLightWeek', planId: P, from: MONDAY, exerciseIds: [] }], created)).toThrow('Exercises')
  })

  it('follows an Exercise swapped on every day, and stays with an Exercise still planned on another day', () => {
    const shared = sharedExercise()
    const marked = plansAfter([{ type: 'startEarlyLightWeek', planId: P, from: MONDAY, exerciseIds: [shared] }], created)
    const oneDay = plansAfter([{ type: 'swapPlannedExercise', planId: P, blockId: B, dayId: ids.day('b1-d1'), exerciseId: shared, name: 'Supino novo', newExerciseId: ids.exercise('e-new'), today: TODAY }], marked)
    expect(early(oneDay)).toEqual([{ from: MONDAY, exerciseIds: [shared] }])
    const everyDay = plansAfter([{ type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: shared, name: 'Supino novo', newExerciseId: ids.exercise('e-new'), today: TODAY }], marked)
    expect(early(everyDay)).toEqual([{ from: MONDAY, exerciseIds: [ids.exercise('e-new')] }])
  })
})

describe('an early light week when blocks share an Exercise', () => {
  it('follows the swap in the block that was swapped, though another block still plans the Exercise', () => {
    const shared = sharedExercise()
    const both = plansAfter([{ type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B }], created)
    expect(both.plans[0].blocks.every((b) => b.days.some((d) => d.exercises.some((p) => p.exerciseId === shared)))).toBe(true)
    const marked = plansAfter([{ type: 'startEarlyLightWeek', planId: P, from: MONDAY, exerciseIds: [shared] }], both)
    const swapped = plansAfter([{ type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: shared, name: 'Supino novo', newExerciseId: ids.exercise('e-new'), today: TODAY }], marked)
    expect(early(swapped)).toEqual([{ from: MONDAY, exerciseIds: [ids.exercise('e-new')] }])
  })
})

describe('swapping an Exercise on every day', () => {
  it('replaces it on each day of the block that plans it, with one new Exercise Run', () => {
    const shared = sharedExercise()
    const days = (state: typeof created) => state.plans[0].blocks[0].days.filter((d) => d.exercises.some((p) => p.exerciseId === shared))
    expect(days(created).length).toBeGreaterThan(1)
    const swapped = plansAfter([{ type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: shared, name: 'Supino novo', newExerciseId: ids.exercise('e-new'), today: TODAY }], created)
    expect(days(swapped)).toHaveLength(0)
    const block = swapped.plans[0].blocks[0]
    expect(block.days.filter((d) => d.exercises.some((p) => p.exerciseId === ids.exercise('e-new')))).toHaveLength(days(created).length)
    expect(block.runs.filter((r) => r.exerciseId === ids.exercise('e-new'))).toEqual([expect.objectContaining({ since: TODAY })])
  })

  it('swaps one day only when the plan asks for just that day', () => {
    const shared = sharedExercise()
    const swapped = plansAfter([{ type: 'swapPlannedExercise', planId: P, blockId: B, dayId: ids.day('b1-d1'), exerciseId: shared, name: 'Supino novo', newExerciseId: ids.exercise('e-new'), today: TODAY }], created)
    const plannedOn = (id: typeof shared) => swapped.plans[0].blocks[0].days.filter((d) => d.exercises.some((p) => p.exerciseId === id)).length
    expect(plannedOn(ids.exercise('e-new'))).toBe(1)
    expect(plannedOn(shared)).toBeGreaterThan(0)
  })
})
