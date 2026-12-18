import { describe, expect, it } from 'vitest'
import type { ExerciseId } from '../../../domain/types.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { blockExercises } from '../../../domain/exerciseRuns.ts'
import type { PlanChange } from '../planChange.ts'
import { B, date, ids, P, TODAY } from '../../../domain/workoutFixtures.ts'
import { created, UPPER } from './planFixtures.ts'
import { plansAfter } from '../plansAfter.ts'
import { changePlans } from '../planChange.ts'
import type { PlansAndExercises } from '../planChange.ts'

const LATER = date('2026-11-16')
const LOWER = created.plans[0].blocks[0].days[1]
const FULL = expectPresent(created.plans[0].blocks[0].days[2])
const idOf = (s: PlansAndExercises, name: string): ExerciseId => {
  const found = s.exercises.find((e) => e.name === name)
  if (!found) throw new Error(`No Exercise named ${name}`)
  return found.id
}
const BENCH = idOf(created, 'Flat Barbell Bench Press')
const PRESS = idOf(created, 'Standing Overhead Barbell Press')
const RAISES = idOf(created, 'Dumbbell Lateral Raises')
const ROWS = idOf(created, 'Bent Over Barbell Rows')
const PULL_UPS = idOf(created, 'Pull-Ups')
const CURLS = idOf(created, 'Standing Barbell Curls')
const SQUATS = idOf(created, 'Barbell Squats')
const runsOf = (s: PlansAndExercises, blockIndex: number) => s.plans[0].blocks[blockIndex].runs
const runOf = (s: PlansAndExercises, exerciseId: ExerciseId) => runsOf(s, 0).find((r) => r.exerciseId === exerciseId)
const setWeeks = (exerciseId: ExerciseId, weeks: number | null): PlanChange => ({ type: 'setExerciseRunWeeks', planId: P, blockId: B, exerciseId, weeks })
const add = (dayId: typeof UPPER.id, name: string): PlanChange => ({ type: 'addPlannedExercise', planId: P, blockId: B, dayId, name, newExerciseId: ids.exercise(`new ${name}`), today: LATER })
const swap = (dayId: typeof UPPER.id, exerciseId: ExerciseId, name: string): PlanChange => ({ type: 'swapPlannedExercise', planId: P, blockId: B, dayId, exerciseId, name, newExerciseId: ids.exercise(`new ${name}`), today: LATER })
const remove = (dayId: typeof UPPER.id, exerciseId: ExerciseId): PlanChange => ({ type: 'removePlannedExercise', planId: P, blockId: B, dayId, exerciseId })
const runIdsMatchPlanned = (s: PlansAndExercises) =>
  s.plans.every((p) => p.blocks.every((b) => JSON.stringify(b.runs.map((r) => r.exerciseId).toSorted()) === JSON.stringify(blockExercises(b).toSorted())))

describe('one Exercise Run per Exercise per Training Block', () => {
  it('a new plan’s block starts a run for each Exercise from the day it was made, as long as its role on the first day it is planned', () => {
    expect(runsOf(created, 0).map((r) => r.exerciseId).toSorted()).toEqual(blockExercises(created.plans[0].blocks[0]).toSorted())
    expect([BENCH, PRESS, ROWS, PULL_UPS].map((e) => runOf(created, e))).toEqual([
      { exerciseId: BENCH, weeks: null, since: TODAY },
      { exerciseId: PRESS, weeks: 12, since: TODAY },
      { exerciseId: ROWS, weeks: null, since: TODAY },
      { exerciseId: PULL_UPS, weeks: 12, since: TODAY },
    ])
  })

  it('setting an Exercise’s weeks sets its block’s one run, 1 to 52 or no limit, and refuses any other length', () => {
    expect(runOf(plansAfter([setWeeks(PRESS, 12)], created), PRESS)).toEqual({ exerciseId: PRESS, weeks: 12, since: TODAY })
    expect([1, 52, null].map((w) => runOf(plansAfter([setWeeks(PRESS, w)], created), PRESS)?.weeks)).toEqual([1, 52, null])
    for (const weeks of [0, 53, 2.5]) expect(changePlans(created, setWeeks(PRESS, weeks)).kind).toBe('refused')
  })

  it('Manter keeps the run’s length and start and stores the day it was tapped; a swap starts a new run without it', () => {
    const keep: PlanChange = { type: 'keepExerciseRun', planId: P, blockId: B, exerciseId: PRESS, today: LATER }
    const kept = plansAfter([keep], created)
    expect(runOf(kept, PRESS)).toEqual({ exerciseId: PRESS, weeks: 12, since: TODAY, kept: LATER })
    const trocar: PlanChange = { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PRESS, name: 'Arnold Press', newExerciseId: ids.exercise('arnold'), today: LATER }
    const swapped = plansAfter([trocar], kept)
    expect(runOf(swapped, idOf(swapped, 'Arnold Press'))).toEqual({ exerciseId: idOf(swapped, 'Arnold Press'), weeks: 12, since: LATER })
  })

  it('adding an Exercise new to the block starts its run today at its role’s length; adding one planned on another day joins its run', () => {
    const s = plansAfter([add(UPPER.id, 'Hammer Curls'), setWeeks(CURLS, 5), add(LOWER.id, 'Standing Barbell Curls')], created)
    expect(runOf(s, idOf(s, 'Hammer Curls'))).toEqual({ exerciseId: idOf(s, 'Hammer Curls'), weeks: 12, since: LATER })
    expect(runOf(s, CURLS)).toEqual({ exerciseId: CURLS, weeks: 5, since: TODAY })
  })

  it('swapping into an Exercise new to the block starts its run today as long as the old one, and the old run ends with its last day', () => {
    const s = plansAfter([setWeeks(RAISES, 6), swap(UPPER.id, RAISES, 'Cable Lateral Raises')], created)
    expect(runOf(s, idOf(s, 'Cable Lateral Raises'))).toEqual({ exerciseId: idOf(s, 'Cable Lateral Raises'), weeks: 6, since: LATER })
    expect(runOf(s, RAISES)).toBeUndefined()
  })

  it('swapping into an Exercise planned on another day joins its run, and the old one keeps its run on the days it is still planned', () => {
    const s = plansAfter([setWeeks(CURLS, 5), swap(LOWER.id, SQUATS, 'Standing Barbell Curls')], created)
    expect(runOf(s, CURLS)).toEqual({ exerciseId: CURLS, weeks: 5, since: TODAY })
    expect(runOf(s, SQUATS)).toEqual({ exerciseId: SQUATS, weeks: null, since: TODAY })
  })

  it('Trocar swaps the Exercise on every day it is planned and moves its run to the new Exercise from today', () => {
    const trocar: PlanChange = { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PULL_UPS, name: 'Lat Pulldowns', newExerciseId: ids.exercise('lat'), today: LATER }
    const s = plansAfter([setWeeks(PULL_UPS, 10), trocar], created)
    const lat = idOf(s, 'Lat Pulldowns')
    expect([s.plans[0].blocks[0].days[0], s.plans[0].blocks[0].days[2]].map((d) => expectPresent(d).exercises.some((p) => p.exerciseId === lat))).toEqual([true, true])
    expect(runOf(s, lat)).toEqual({ exerciseId: lat, weeks: 10, since: LATER })
    expect(runOf(s, PULL_UPS)).toBeUndefined()
  })

  it('Trocar into an Exercise a day already plans removes the old one from that day too, so it is gone from every day with its run', () => {
    const trocar: PlanChange = { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PRESS, name: 'Standing Barbell Curls', newExerciseId: ids.exercise('x'), today: LATER }
    const s = plansAfter([trocar], created)
    const [upper, , maybeFull] = s.plans[0].blocks[0].days
    const full = expectPresent(maybeFull)
    expect(upper.exercises.map((p) => p.exerciseId)).toEqual(UPPER.exercises.map((p) => p.exerciseId).filter((id) => id !== PRESS))
    expect(full.exercises.filter((p) => p.exerciseId === PRESS || p.exerciseId === CURLS).map((p) => p.exerciseId)).toEqual([CURLS])
    expect(runOf(s, PRESS)).toBeUndefined()
  })

  it('Trocar into an Exercise the block already plans joins its run', () => {
    const trocar: PlanChange = { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PRESS, name: 'Hanging Leg Raises', newExerciseId: ids.exercise('x'), today: LATER }
    const raises = idOf(created, 'Hanging Leg Raises')
    expect(runOf(plansAfter([setWeeks(raises, 5), trocar], created), raises)).toEqual({ exerciseId: raises, weeks: 5, since: TODAY })
  })

  it('a copied block carries its runs on', () => {
    const s = plansAfter([setWeeks(PRESS, 3), { type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B }], created)
    expect(runsOf(s, 1)).toEqual(runsOf(s, 0))
  })

  it('removing an Exercise from one of its days keeps its run, and from its last day ends it, so adding it back starts fresh', () => {
    const one = plansAfter([setWeeks(PRESS, 3), remove(UPPER.id, PRESS)], created)
    expect(runOf(one, PRESS)).toEqual({ exerciseId: PRESS, weeks: 3, since: TODAY })
    const gone = plansAfter([remove(FULL.id, PRESS)], one)
    expect(runOf(gone, PRESS)).toBeUndefined()
    expect(runOf(plansAfter([add(LOWER.id, 'Standing Overhead Barbell Press')], gone), PRESS)).toEqual({ exerciseId: PRESS, weeks: 12, since: LATER })
  })

  it('a block never keeps a run for an Exercise none of its days plans, and never lacks one for an Exercise they plan', () => {
    const actions: PlanChange[] = [
      add(UPPER.id, 'Leg Extensions'),
      swap(UPPER.id, ROWS, 'Seated Cable Rows'),
      swap(FULL.id, BENCH, 'Seated Cable Rows'),
      remove(UPPER.id, BENCH),
      { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PRESS, name: 'Leg Extensions', newExerciseId: ids.exercise('x'), today: LATER },
      { type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B },
      remove(UPPER.id, CURLS),
      remove(FULL.id, CURLS),
    ]
    let s = created
    for (const action of actions) {
      s = plansAfter([action], s)
      expect(runIdsMatchPlanned(s)).toBe(true)
    }
  })
})
