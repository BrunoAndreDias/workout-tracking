import { describe, expect, it } from 'vitest'
import type { ExerciseId } from '../../../domain/types.ts'
import { B, block, cycle, date, done, ids, P, pending, planned, PUSH, REMO, run, session, SQUAT, SUPINO, TODAY, trained } from '../../../domain/workoutFixtures.ts'
import type { PlannedExercise, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { blockState } from '../index.ts'
import { MONDAY } from './blockFixtures.ts'

const row = (exerciseId: ExerciseId, weeks: number | null, since: string | null): PlannedExercise => ({ ...planned(exerciseId, 'isolation'), weeks, since: since === null ? null : date(since) })
const runPlan = (one: PlannedExercise[], two: PlannedExercise[] = [], startOn: string | null = null) =>
  cycle(startOn, [
    block('R', 6, [
      { id: ids.day('r1'), name: 'r1', exercises: one },
      { id: ids.day('r2'), name: 'r2', exercises: two },
      { id: ids.day('r3'), name: 'r3', exercises: [] },
    ]),
  ], 'R')
const runs = (plan: ReturnType<typeof runPlan>, sessions: WorkoutSession[], on: string) => blockState(plan, sessions, date(on)).runs.map((r) => [r.exerciseId, r.done, r.status])
const WEEKS = [MONDAY, '2026-10-12', '2026-10-19'].map((d) => trained(d))

describe('Exercise Runs', () => {
  it('counts the training weeks from the week the Exercise came in, of any Exercise, before the week asked about; a week without training pauses it', () => {
    const plan = runPlan([row(REMO, 2, '2026-10-07')])
    const sessions = [trained(MONDAY), trained('2026-10-20')]
    expect(runs(plan, sessions, '2026-10-21')).toEqual([[REMO, 1, 'running']])
    expect(runs(plan, sessions, '2026-10-26')).toEqual([[REMO, 2, 'due']])
  })

  it('names the week the Exercise is in', () => {
    const [remo] = blockState(runPlan([row(REMO, 4, MONDAY)]), WEEKS, date('2026-10-26')).runs
    expect(remo.week).toBe(4)
  })

  it('comes due only at a block change: the weeks it ran before the block’s week 1 must reach its limit', () => {
    expect(runs(runPlan([row(REMO, 2, MONDAY)], [], '2026-10-12'), WEEKS, '2026-10-26')).toEqual([[REMO, 3, 'nextBlock']])
    expect(runs(runPlan([row(REMO, 2, MONDAY)], [], '2026-10-19'), WEEKS, '2026-10-26')).toEqual([[REMO, 3, 'due']])
    expect(runs(runPlan([row(REMO, 2, '2026-10-12')], [], '2026-10-12'), WEEKS, '2026-10-26')).toEqual([[REMO, 2, 'nextBlock']])
  })

  it('a run that reaches its length mid-block changes at the next block, and one short of it is still running', () => {
    expect(runs(runPlan([row(REMO, 3, MONDAY)], [], MONDAY), WEEKS, '2026-10-26')).toEqual([[REMO, 3, 'nextBlock']])
    expect(runs(runPlan([row(REMO, 4, MONDAY)], [], MONDAY), WEEKS, '2026-10-26')).toEqual([[REMO, 3, 'running']])
  })

  it('an Exercise from before runs started the week it was first done, and one never done has run no weeks', () => {
    const plan = runPlan([row(REMO, 1, null), row(SUPINO, 1, null)])
    const sessions = [session('pending-remo', '2026-10-06', [{ exerciseId: REMO, sets: [pending(8, 40)] }]), trained(MONDAY), session('remo', '2026-10-14', [{ exerciseId: REMO, sets: [done(8, 40)] }]), trained('2026-10-19')]
    expect(runs(plan, sessions, '2026-10-26')).toEqual([
      [REMO, 2, 'due'],
      [SUPINO, 0, 'running'],
    ])
  })

  it('an Exercise with no limit is never due', () => {
    const sessions = ['2026-09-07', '2026-09-14', '2026-09-21', MONDAY].map((d) => trained(d))
    expect(runs(runPlan([row(SQUAT, null, '2026-09-01')]), sessions, '2026-10-12')).toEqual([[SQUAT, 4, 'running']])
  })

  it('an Exercise on two days is one run, as long as its longest there and due at its shortest limit', () => {
    const plan = runPlan([row(REMO, 3, '2026-10-12')], [row(REMO, 1, MONDAY)])
    const [remo] = blockState(plan, [trained(MONDAY), trained('2026-10-12')], date('2026-10-19')).runs
    expect(remo).toEqual({ exerciseId: REMO, dayIds: ['r1', 'r2'], weeks: 1, done: 2, week: 3, status: 'due', extended: 6 })
  })

  it('gives a due run the length “Mais 4 semanas” sets, four weeks past what it has run, at most 52', () => {
    const [remo] = blockState(runPlan([row(REMO, 1, MONDAY)]), WEEKS, date('2026-10-26')).runs
    expect(remo.status === 'due' && remo.extended).toBe(7)
    const many = Array.from({ length: 51 }, (_, i) => trained(new Date(Date.UTC(2025, 9, 6 + 7 * i)).toISOString().slice(0, 10)))
    const [capped] = blockState(runPlan([row(REMO, 1, '2025-10-06')]), many, date('2026-10-05')).runs
    expect(capped.status === 'due' && capped.extended).toBe(52)
  })

  it('swapping an Exercise that is due starts a new run, and a copied block carries the run on', () => {
    const raises = PUSH.exercises[2].exerciseId
    const sessions = ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', MONDAY, '2026-10-12', '2026-10-19', '2026-10-26'].map((d, i) => session(`w${i}`, d, [{ exerciseId: raises, sets: [done(12, 8)] }]))
    const history = { ...run([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ppf', today: date('2026-09-01') }]), sessions }
    const dueOn = (s: WorkoutState) => blockState(s.plans[0], s.sessions, TODAY).runs.filter((r) => r.status === 'due' && r.exerciseId === raises).map((r) => r.exerciseId)
    expect(dueOn(history)).toEqual([raises])
    const B2 = ids.block('b2')
    expect(dueOn(run([{ type: 'addBlock', planId: P, blockId: B2, copyOf: B }, { type: 'setCycleStart', planId: P, blockId: B2, since: TODAY }], history))).toEqual([raises])
    const swapped = run([{ type: 'swapPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, exerciseId: raises, name: 'Cable Lateral Raises', newExerciseId: ids.exercise('clr'), today: TODAY }], history)
    expect(dueOn(swapped)).toEqual([])
  })
})
