import { describe, expect, it } from 'vitest'
import type { ExerciseId } from './types.ts'
import { blockExercises } from './exerciseRuns.ts'
import type { WorkoutAction } from './workoutReducer.ts'
import type { WorkoutState } from './workouts.ts'
import { B, created, date, ids, P, PUSH, run, TODAY } from './workoutFixtures.ts'

const LATER = date('2026-11-16')
const PULL = created.plans[0].blocks[0].days[1]
const FULL = created.plans[0].blocks[0].days[2]
const idOf = (s: WorkoutState, name: string): ExerciseId => {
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
const runsOf = (s: WorkoutState, blockIndex: number) => s.plans[0].blocks[blockIndex].runs
const runOf = (s: WorkoutState, exerciseId: ExerciseId) => runsOf(s, 0).find((r) => r.exerciseId === exerciseId)
const setWeeks = (exerciseId: ExerciseId, weeks: number | null): WorkoutAction => ({ type: 'setExerciseRunWeeks', planId: P, blockId: B, exerciseId, weeks })
const add = (dayId: typeof PUSH.id, name: string): WorkoutAction => ({ type: 'addPlannedExercise', planId: P, blockId: B, dayId, name, role: 'isolation', newExerciseId: ids.exercise('new'), today: LATER })
const swap = (dayId: typeof PUSH.id, exerciseId: ExerciseId, name: string): WorkoutAction => ({ type: 'swapPlannedExercise', planId: P, blockId: B, dayId, exerciseId, name, newExerciseId: ids.exercise('new'), today: LATER })
const remove = (dayId: typeof PUSH.id, exerciseId: ExerciseId): WorkoutAction => ({ type: 'removePlannedExercise', planId: P, blockId: B, dayId, exerciseId })
const runIdsMatchPlanned = (s: WorkoutState) =>
  s.plans.every((p) => p.blocks.every((b) => JSON.stringify(b.runs.map((r) => r.exerciseId).toSorted()) === JSON.stringify(blockExercises(b).toSorted())))

describe('one Exercise Run per Exercise per Training Block', () => {
  it('a new plan’s block starts a run for each Exercise from the day it was made, as long as its role on the first day it is planned', () => {
    expect(runsOf(created, 0).map((r) => r.exerciseId).toSorted()).toEqual(blockExercises(created.plans[0].blocks[0]).toSorted())
    expect([BENCH, PRESS, ROWS, PULL_UPS].map((e) => runOf(created, e))).toEqual([
      { exerciseId: BENCH, weeks: null, since: TODAY },
      { exerciseId: PRESS, weeks: 8, since: TODAY },
      { exerciseId: ROWS, weeks: null, since: TODAY },
      { exerciseId: PULL_UPS, weeks: 8, since: TODAY },
    ])
  })

  it('setting an Exercise’s weeks sets its block’s one run, 1 to 52 or no limit, and refuses any other length', () => {
    expect(runOf(run([setWeeks(PRESS, 12)], created), PRESS)).toEqual({ exerciseId: PRESS, weeks: 12, since: TODAY })
    expect([1, 52, null].map((w) => runOf(run([setWeeks(PRESS, w)], created), PRESS)?.weeks)).toEqual([1, 52, null])
    for (const weeks of [0, 53, 2.5]) expect(run([setWeeks(PRESS, weeks)], created)).toBe(created)
  })

  it('adding an Exercise new to the block starts its run today at its role’s length; adding one planned on another day joins its run', () => {
    const s = run([add(PUSH.id, 'Leg Extensions'), setWeeks(CURLS, 5), add(PUSH.id, 'Standing Barbell Curls')], created)
    expect(runOf(s, idOf(s, 'Leg Extensions'))).toEqual({ exerciseId: idOf(s, 'Leg Extensions'), weeks: 8, since: LATER })
    expect(runOf(s, CURLS)).toEqual({ exerciseId: CURLS, weeks: 5, since: TODAY })
  })

  it('swapping into an Exercise new to the block starts its run today as long as the old one, and the old run ends with its last day', () => {
    const s = run([setWeeks(RAISES, 6), swap(PUSH.id, RAISES, 'Cable Lateral Raises')], created)
    expect(runOf(s, idOf(s, 'Cable Lateral Raises'))).toEqual({ exerciseId: idOf(s, 'Cable Lateral Raises'), weeks: 6, since: LATER })
    expect(runOf(s, RAISES)).toBeUndefined()
  })

  it('swapping into an Exercise planned on another day joins its run, and the old one keeps its run on the days it is still planned', () => {
    const s = run([setWeeks(CURLS, 5), swap(PUSH.id, PRESS, 'Standing Barbell Curls')], created)
    expect(runOf(s, CURLS)).toEqual({ exerciseId: CURLS, weeks: 5, since: TODAY })
    expect(runOf(s, PRESS)).toEqual({ exerciseId: PRESS, weeks: 8, since: TODAY })
  })

  it('Mais 4 semanas sets the run’s length', () => {
    const s = run([{ type: 'setExerciseRunWeeks', planId: P, blockId: B, exerciseId: PULL_UPS, weeks: 12 }], created)
    expect(runOf(s, PULL_UPS)?.weeks).toBe(12)
  })

  it('Trocar swaps the Exercise on every day it is planned and moves its run to the new Exercise from today', () => {
    const trocar: WorkoutAction = { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PULL_UPS, name: 'Lat Pulldowns', newExerciseId: ids.exercise('lat'), today: LATER }
    const s = run([setWeeks(PULL_UPS, 10), trocar], created)
    const lat = idOf(s, 'Lat Pulldowns')
    expect([s.plans[0].blocks[0].days[1], s.plans[0].blocks[0].days[2]].map((d) => d.exercises.some((p) => p.exerciseId === lat))).toEqual([true, true])
    expect(runOf(s, lat)).toEqual({ exerciseId: lat, weeks: 10, since: LATER })
    expect(runOf(s, PULL_UPS)).toBeUndefined()
  })

  it('Trocar into an Exercise a day already plans removes the old one from that day too, so it is gone from every day with its run', () => {
    const trocar: WorkoutAction = { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PRESS, name: 'Standing Barbell Curls', newExerciseId: ids.exercise('x'), today: LATER }
    const s = run([trocar], created)
    const [push, , full] = s.plans[0].blocks[0].days
    expect(push.exercises.map((p) => p.exerciseId)).toEqual([BENCH, CURLS, ...PUSH.exercises.slice(2).map((p) => p.exerciseId)])
    expect(full.exercises.filter((p) => p.exerciseId === PRESS || p.exerciseId === CURLS).map((p) => p.exerciseId)).toEqual([CURLS])
    expect(runOf(s, PRESS)).toBeUndefined()
  })

  it('Trocar into an Exercise the block already plans joins its run', () => {
    const trocar: WorkoutAction = { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PRESS, name: 'Hanging Leg Raises', newExerciseId: ids.exercise('x'), today: LATER }
    const raises = idOf(created, 'Hanging Leg Raises')
    expect(runOf(run([setWeeks(raises, 5), trocar], created), raises)).toEqual({ exerciseId: raises, weeks: 5, since: TODAY })
  })

  it('a copied block carries its runs on', () => {
    const s = run([setWeeks(PRESS, 3), { type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B }], created)
    expect(runsOf(s, 1)).toEqual(runsOf(s, 0))
  })

  it('removing an Exercise from one of its days keeps its run, and from its last day ends it, so adding it back starts fresh', () => {
    const one = run([setWeeks(PRESS, 3), remove(PUSH.id, PRESS)], created)
    expect(runOf(one, PRESS)).toEqual({ exerciseId: PRESS, weeks: 3, since: TODAY })
    const gone = run([remove(FULL.id, PRESS)], one)
    expect(runOf(gone, PRESS)).toBeUndefined()
    expect(runOf(run([add(PULL.id, 'Standing Overhead Barbell Press')], gone), PRESS)).toEqual({ exerciseId: PRESS, weeks: 8, since: LATER })
  })

  it('a block never keeps a run for an Exercise none of its days plans, and never lacks one for an Exercise they plan', () => {
    const actions: WorkoutAction[] = [
      add(PUSH.id, 'Leg Extensions'),
      swap(PULL.id, ROWS, 'Seated Cable Rows'),
      swap(FULL.id, BENCH, 'Seated Cable Rows'),
      remove(PUSH.id, BENCH),
      { type: 'swapExerciseRun', planId: P, blockId: B, exerciseId: PRESS, name: 'Leg Extensions', newExerciseId: ids.exercise('x'), today: LATER },
      { type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B },
      remove(PULL.id, CURLS),
      remove(FULL.id, CURLS),
    ]
    let s = created
    for (const action of actions) {
      s = run([action], s)
      expect(runIdsMatchPlanned(s)).toBe(true)
    }
  })
})
