import { describe, expect, it } from 'vitest'
import type { ExerciseId } from '../../../domain/types.ts'
import { B, block, cycle, date, done, exerciseRun, ids, P, planned, REMO, session, SQUAT, SUPINO, TODAY, trained } from '../../../domain/workoutFixtures.ts'
import { emptyWorkouts } from '../../../domain/workouts.ts'
import type { ExerciseRun, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { changePlans } from '../../workout-plan/planChange.ts'
import type { PlanChange } from '../../workout-plan/planChange.ts'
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
    expect(remo).toEqual({ exerciseId: REMO, dayIds: ['r1', 'r2'], weeks: 2, done: 2, week: 3, status: 'due', extended: 6 })
  })

  it('gives a due run the length “Mais 4 semanas” sets, four weeks past what it has run, at most 52', () => {
    const [remo] = blockState(runPlan([exerciseRun(REMO, 1, MONDAY)], [], null), WEEKS, date('2026-10-26')).runs
    expect(remo.status === 'due' && remo.extended).toBe(7)
    const many = Array.from({ length: 51 }, (_, i) => trained(new Date(Date.UTC(2025, 9, 6 + 7 * i)).toISOString().slice(0, 10)))
    const [capped] = blockState(runPlan([exerciseRun(REMO, 1, '2025-10-06')], [], null), many, date('2026-10-05')).runs
    expect(capped.status === 'due' && capped.extended).toBe(52)
  })

  it('swapping an Exercise that is due starts a new run, and a copied block carries the run on', () => {
    const run = (changes: PlanChange[], from: WorkoutState): WorkoutState =>
      changes.reduce((s, change) => {
        const next = changePlans(s, s.exercises, change)
        return { ...s, ...next.plans, exercises: next.exercises }
      }, from)
    const made = run([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ppf', today: date('2026-09-01') }], emptyWorkouts())
    const push = made.plans[0].blocks[0].days[0]
    const raises = push.exercises[2].exerciseId
    const sessions = ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', MONDAY, '2026-10-12', '2026-10-19', '2026-10-26'].map((d, i) => session(`w${i}`, d, [{ exerciseId: raises, sets: [done(12, 8)] }]))
    const history = { ...made, sessions }
    const dueOn = (s: WorkoutState) => blockState(s.plans[0], s.sessions, TODAY).runs.filter((r) => r.status === 'due' && r.exerciseId === raises).map((r) => r.exerciseId)
    expect(dueOn(history)).toEqual([raises])
    const B2 = ids.block('b2')
    expect(dueOn(run([{ type: 'addBlock', planId: P, blockId: B2, copyOf: B }, { type: 'setCycleStart', planId: P, blockId: B2, since: TODAY }], history))).toEqual([raises])
    const swapped = run([{ type: 'swapPlannedExercise', planId: P, blockId: B, dayId: push.id, exerciseId: raises, name: 'Cable Lateral Raises', newExerciseId: ids.exercise('clr'), today: TODAY }], history)
    expect(dueOn(swapped)).toEqual([])
  })
})
