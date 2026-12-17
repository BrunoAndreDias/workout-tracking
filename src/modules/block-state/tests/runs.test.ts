import { describe, expect, it } from 'vitest'
import type { ExerciseId } from '../../../domain/types.ts'
import { B, block, cycle, date, done, exerciseRun, ids, P, planned, REMO, session, SQUAT, SUPINO, TODAY, trained } from '../../../domain/workoutFixtures.ts'
import { emptyWorkouts } from '../../../domain/workouts.ts'
import type { ExerciseRun, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { plansAfter } from '../../workout-plan/plansAfter.ts'
import { blockState } from '../index.ts'
import { MONDAY } from './blockFixtures.ts'

const runPlan = (one: ExerciseRun[], two: ExerciseId[], startOn: string | null) =>
  cycle(startOn, [
    {
      ...block('R', 6, [
        { id: ids.day('r1'), name: 'r1', exercises: one.map((r) => planned(r.exerciseId, 'isolation')) },
        { id: ids.day('r2'), name: 'r2', exercises: two.map((e) => planned(e, 'isolation')) },
        { id: ids.day('r3'), name: 'r3', exercises: [] },
      ]),
      runs: one,
    },
  ], 'R')
const runs = (plan: ReturnType<typeof runPlan>, sessions: WorkoutSession[], on: string) => blockState(plan, sessions, date(on)).runs.map((r) => [r.exerciseId, r.done, r.status])
const weeklyFrom = (monday: string, count: number) => Array.from({ length: count }, (_, i) => trained(new Date(Date.parse(monday) + 7 * i * 86_400_000).toISOString().slice(0, 10)))
const WEEKS = [MONDAY, '2026-10-12', '2026-10-19'].map((d) => trained(d))

describe('Exercise Runs', () => {
  it('counts the training weeks from the week the Exercise came in, of any Exercise, before the week asked about; a week without training pauses it', () => {
    const plan = runPlan([exerciseRun(REMO, 2, '2026-10-07')], [], null)
    const sessions = [trained(MONDAY), trained('2026-10-20')]
    expect(runs(plan, sessions, '2026-10-21')).toEqual([[REMO, 1, 'running']])
    expect(runs(plan, sessions, '2026-10-26')).toEqual([[REMO, 2, 'due']])
  })

  it('names the week the Exercise is in', () => {
    const [remo] = blockState(runPlan([exerciseRun(REMO, 4, MONDAY)], [], null), WEEKS, date('2026-10-26')).runs
    expect(remo.week).toBe(4)
  })

  it('comes due only at a block change: the weeks it ran before the block’s week 1 must reach its limit', () => {
    expect(runs(runPlan([exerciseRun(REMO, 2, MONDAY)], [], '2026-10-12'), WEEKS, '2026-10-26')).toEqual([[REMO, 3, 'nextBlock']])
    expect(runs(runPlan([exerciseRun(REMO, 2, MONDAY)], [], '2026-10-19'), WEEKS, '2026-10-26')).toEqual([[REMO, 3, 'due']])
    expect(runs(runPlan([exerciseRun(REMO, 2, '2026-10-12')], [], '2026-10-12'), WEEKS, '2026-10-26')).toEqual([[REMO, 2, 'nextBlock']])
  })

  it('a run that reaches its length mid-block changes at the next block, and one short of it is still running', () => {
    expect(runs(runPlan([exerciseRun(REMO, 3, MONDAY)], [], MONDAY), WEEKS, '2026-10-26')).toEqual([[REMO, 3, 'nextBlock']])
    expect(runs(runPlan([exerciseRun(REMO, 4, MONDAY)], [], MONDAY), WEEKS, '2026-10-26')).toEqual([[REMO, 3, 'running']])
  })

  it('an Exercise never trained since its run started has run no weeks', () => {
    expect(runs(runPlan([exerciseRun(SUPINO, 1, '2026-10-26')], [], null), WEEKS, '2026-10-26')).toEqual([[SUPINO, 0, 'running']])
  })

  it('an Exercise with no limit is never due', () => {
    const sessions = ['2026-09-07', '2026-09-14', '2026-09-21', MONDAY].map((d) => trained(d))
    expect(runs(runPlan([exerciseRun(SQUAT, null, '2026-09-01')], [], null), sessions, '2026-10-12')).toEqual([[SQUAT, 4, 'running']])
  })

  it('an Exercise on two days is the block’s one run, read the same on both days', () => {
    const plan = runPlan([exerciseRun(REMO, 2, MONDAY)], [REMO], null)
    const [remo] = blockState(plan, [trained(MONDAY), trained('2026-10-12')], date('2026-10-19')).runs
    expect(remo).toEqual({ exerciseId: REMO, dayIds: ['r1', 'r2'], weeks: 2, done: 2, week: 3, keptWeek: null, principal: false, status: 'due', review: { kind: 'length' } })
  })

  it('“Manter” takes a due run off the list, and its length counts again from that day', () => {
    const plan = { ...runPlan([exerciseRun(REMO, 2, MONDAY)], [], null), id: P }
    const today = date('2026-10-26')
    const [due] = blockState(plan, WEEKS, today).runs
    expect(due.status).toBe('due')
    const after = plansAfter([{ type: 'keepExerciseRun', planId: P, blockId: ids.block('R'), exerciseId: REMO, today }], { ...emptyWorkouts(), plans: [plan], activePlanId: P, sessions: WEEKS })
    const [kept] = blockState(after.plans[0], after.sessions, today).runs
    expect([kept.status, kept.week, kept.keptWeek, kept.weeks]).toEqual(['running', 4, 1, 2])
    const twoMore = [...WEEKS, trained('2026-10-26'), trained('2026-11-02')]
    expect(blockState(after.plans[0], twoMore, date('2026-11-09')).runs.map((r) => [r.status, r.keptWeek])).toEqual([['due', 3]])
  })

  it('with a new plan’s 12-week block, a 12-week accessory run started in week 1 runs the whole block and comes due at week 13', () => {
    const made = plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', layout: 'varied', today: date('2026-08-31') }], emptyWorkouts())
    const raises = made.plans[0].blocks[0].days[0].exercises[4].exerciseId
    const sessions = weeklyFrom('2026-08-31', 12)
    const raisesOn = (on: string) => blockState(made.plans[0], sessions, date(on)).runs.filter((r) => r.exerciseId === raises).map((r) => [r.weeks, r.week, r.status])
    expect(raisesOn('2026-10-26')).toEqual([[12, 9, 'running']])
    expect(raisesOn('2026-11-23')).toEqual([[12, 13, 'due']])
  })

  it('swapping an Exercise that is due starts a new run, and a copied block carries the run on', () => {
    const created = plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', layout: 'varied', today: date('2026-09-01') }], emptyWorkouts())
    const made = plansAfter([{ type: 'setBlockWeeks', planId: P, blockId: B, weeks: 8 }], created)
    const upper = made.plans[0].blocks[0].days[0]
    const raises = upper.exercises[4].exerciseId
    const sessions = ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', MONDAY, '2026-10-12', '2026-10-19', '2026-10-26'].map((d, i) => session(`w${i}`, d, [{ exerciseId: raises, sets: [done(12, 8)] }]))
    const history = { ...made, sessions }
    const dueOn = (s: WorkoutState) => blockState(s.plans[0], s.sessions, TODAY).runs.filter((r) => r.status === 'due' && r.exerciseId === raises).map((r) => r.exerciseId)
    expect(dueOn(history)).toEqual([raises])
    const B2 = ids.block('b2')
    expect(dueOn(plansAfter([{ type: 'addBlock', planId: P, blockId: B2, copyOf: B }, { type: 'setCycleStart', planId: P, blockId: B2, since: TODAY }], history))).toEqual([raises])
    const swapped = plansAfter([{ type: 'swapPlannedExercise', planId: P, blockId: B, dayId: upper.id, exerciseId: raises, name: 'Cable Lateral Raises', newExerciseId: ids.exercise('clr'), today: TODAY }], history)
    expect(dueOn(swapped)).toEqual([])
  })
})
