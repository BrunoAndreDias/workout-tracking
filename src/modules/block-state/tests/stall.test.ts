import { describe, expect, it } from 'vitest'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import { addDays } from '../../../domain/dates.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { block, cycle, date, done, exerciseRun, ids, planned, REMO, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseRun, LoggedSet, Role, SessionExercise, SetTarget, WorkoutSession } from '../../../domain/workouts.ts'
import { blockState, painStates } from '../index.ts'
import type { RunState } from '../index.ts'

const FIRST = date('2026-06-01')
const mondayAfter = (weeks: number): IsoDate => addDays(FIRST, 7 * weeks)

type Week = readonly LoggedSet[] | { readonly light: readonly LoggedSet[] } | null

const exerciseIn = (exerciseId: ExerciseId, week: Week): SessionExercise | null => {
  if (week === null) return null
  if ('light' in week) return { exerciseId, sets: week.light, target: { kg: 20, reps: 10, rir: 4, light: true } }
  return { exerciseId, sets: week }
}

const weekly = (exerciseId: ExerciseId, weeks: readonly Week[], from = 0): WorkoutSession[] =>
  weeks.map((week, i) => {
    const on = mondayAfter(from + i)
    const exercise = exerciseIn(exerciseId, week)
    return session(`${exerciseId}-${on}`, on, [{ exerciseId: SUPINO === exerciseId ? REMO : SUPINO, sets: [done(5, 60)] }, ...(exercise ? [exercise] : [])])
  })

const at = (kg: number | null, reps: number, rir: number | null = 2): LoggedSet[] => [done(reps, kg, rir)]

const planWith = (run: ExerciseRun, role: Role, blockWeeks: number, otherDayRole: Role | null = null) => {
  const days = [
    { id: ids.day('s1'), name: 's1', exercises: [planned(run.exerciseId, role)] },
    { id: ids.day('s2'), name: 's2', exercises: otherDayRole ? [planned(run.exerciseId, otherDayRole)] : [] },
    { id: ids.day('s3'), name: 's3', exercises: [] },
  ] as const
  return cycle(FIRST, [{ ...block('S', blockWeeks, [...days]), runs: [run] }], 'S')
}

interface Setup {
  readonly weeks: readonly Week[]
  readonly role?: Role
  readonly otherDayRole?: Role
  readonly length?: number | null
  readonly kept?: IsoDate
  readonly blockWeeks?: number
  readonly on?: IsoDate
}

const reviewOf = ({ weeks, role = 'isolation', otherDayRole, length = 12, kept, blockWeeks = weeks.length, on = mondayAfter(weeks.length) }: Setup): RunState => {
  const run = { ...exerciseRun(REMO, length, FIRST), ...(kept && { kept }) }
  const [state] = blockState(planWith(run, role, blockWeeks, otherDayRole ?? null), weekly(REMO, weeks), on).runs
  return state
}

const due = (state: RunState) => (state.status === 'due' ? state.review : null)

const RISING = [at(20, 10), at(22, 10), at(24, 10), at(26, 10), at(28, 10)]
const FLAT = [at(26, 10), at(26, 10), at(26, 10), at(26, 10), at(26, 10)]

describe('reviewing an Exercise when it stalls', () => {
  it('lists an accessory whose last 4 scored weeks have no new best, counting the scored weeks since its best and leaving out a week its sessions started light', () => {
    const state = reviewOf({ weeks: [...RISING, { light: at(20, 5) }, ...FLAT] })
    expect(due(state)).toEqual({ kind: 'stalled', weeks: 5 })
    expect(state.principal).toBe(false)
  })

  it('does not list an Exercise with a new best in its last 4 scored weeks, however small', () => {
    expect(reviewOf({ weeks: [...RISING, at(26, 10), at(26, 10), at(26, 10), at(28.5, 10)] }).status).toBe('running')
  })

  it('needs 5 scored weeks to judge: with 4 it stays, and a week without the Exercise is not scored', () => {
    expect(reviewOf({ weeks: [at(30, 10), at(20, 10), null, at(20, 10), at(20, 10)] }).status).toBe('running')
    expect(due(reviewOf({ weeks: [at(30, 10), at(20, 10), null, at(20, 10), at(20, 10), at(20, 10)] }))).toEqual({ kind: 'stalled', weeks: 4 })
  })

  it('scores a week by its best Estimated 1RM, with a set of no RIR at the low end of the target its session kept', () => {
    const sessions = (aimed: number) => [
      session('kept', FIRST, [{ exerciseId: REMO, sets: [done(8, 50, null)], target: { kg: 50, reps: 8, rir: aimed } }]),
      ...weekly(REMO, [at(50, 8, 2), at(50, 8, 2), at(50, 8, 2), at(50, 8, 3)], 1),
    ]
    const run = exerciseRun(REMO, 12, FIRST)
    const stateFor = (aimed: number) => blockState(planWith(run, 'isolation', 5), sessions(aimed), mondayAfter(5)).runs[0]
    expect(stateFor(2).status).toBe('running')
    expect(due(stateFor(3))).toEqual({ kind: 'stalled', weeks: 4 })
  })

  it('reads a session that kept no target against the fixed value of its Role, so a Nível change cannot rewrite a judged stall', () => {
    const first = (target?: SetTarget) => session('kept', FIRST, [{ exerciseId: REMO, sets: [done(8, 50, null)], ...(target && { target }) }])
    const run = exerciseRun(REMO, 12, FIRST)
    const stateFor = (kept: WorkoutSession) => blockState(planWith(run, 'main', 5), [kept, ...weekly(REMO, [at(50, 8, 2), at(50, 8, 2), at(50, 8, 2), at(50, 8, 3)], 1)], mondayAfter(5)).runs[0]
    expect(stateFor(first())).toEqual(stateFor(first({ kg: 50, reps: 8, rir: 2 })))
    expect(stateFor(first())).not.toEqual(stateFor(first({ kg: 50, reps: 8, rir: 3 })))
  })

  it('scores a bodyweight Exercise by load first, then reps plus RIR, so a first kilo added is progress though the reps drop', () => {
    const base = [at(null, 8), at(null, 10), at(null, 12), at(null, 12), at(null, 12), at(null, 12), at(null, 12)]
    expect(due(reviewOf({ weeks: [...base, at(null, 12)] }))).toEqual({ kind: 'stalled', weeks: 5 })
    expect(reviewOf({ weeks: [...base, at(1, 6)] }).status).toBe('running')
    expect(reviewOf({ weeks: [...base, at(null, 13)] }).status).toBe('running')
  })

  it('judges only the weeks before the block began, so the list holds for the whole block', () => {
    const stalled = [...RISING, ...FLAT]
    const blockWeeks = stalled.length
    const later = (extra: readonly Week[]) => reviewOf({ weeks: [...stalled, ...extra], blockWeeks, on: mondayAfter(stalled.length + extra.length) })
    expect(due(later([at(40, 10), at(40, 10)]))).toEqual({ kind: 'stalled', weeks: 5 })
    const rising = reviewOf({ weeks: [...RISING, at(30, 10), ...FLAT], blockWeeks: 6, on: mondayAfter(11) })
    expect(rising.status).toBe('running')
  })

  it('a Principal is listed only when it stalls, never by its length', () => {
    const stalled = reviewOf({ weeks: [...RISING, ...FLAT], role: 'main', length: null })
    expect([due(stalled), stalled.principal]).toEqual([{ kind: 'stalled', weeks: 5 }, true])
    expect(reviewOf({ weeks: Array.from({ length: 10 }, (_, i) => at(20 + i, 10)), role: 'main', length: 4 }).status).toBe('running')
  })

  it('an Exercise that is Principal on any day of the block counts as Principal', () => {
    expect(reviewOf({ weeks: [...RISING, ...FLAT], role: 'isolation', otherDayRole: 'main' }).principal).toBe(true)
  })

  it('lists a progressing accessory whose run reaches its length, and shows a stall over its length', () => {
    const climbing = Array.from({ length: 12 }, (_, i) => at(20 + i, 10))
    const state = reviewOf({ weeks: climbing })
    expect([due(state), state.done]).toEqual([{ kind: 'length' }, 12])
    expect(due(reviewOf({ weeks: [...climbing.slice(0, 8), ...FLAT.slice(0, 4)] }))).toEqual({ kind: 'stalled', weeks: 4 })
  })

  it('counts weeks held by pain as Scored Weeks, and a stalled Exercise with pain twice in a row has both its stall review and its pain review', () => {
    const weeks = [...RISING, ...FLAT]
    const sessions = weekly(REMO, weeks).map((s, i) => (i < weeks.length - 2 ? s : { ...s, exercises: s.exercises.map((e) => (e.exerciseId === REMO ? { ...e, pain: 7 } : e)) }))
    const plan = planWith(exerciseRun(REMO, 12, FIRST), 'main', weeks.length)
    expect(due(blockState(plan, sessions, mondayAfter(weeks.length)).runs[0])).toEqual({ kind: 'stalled', weeks: 5 })
    expect(painStates(plan, sessions, mondayAfter(weeks.length), DEFAULT_PROGRESSION.bands).map((p) => [p.exerciseId, p.review !== null])).toEqual([[REMO, true]])
  })

  it('after Manter a stall is listed again only once 4 scored weeks since that day bring no new best, and the length counts again from that day', () => {
    const weeks = [...RISING, ...FLAT]
    expect(reviewOf({ weeks, kept: mondayAfter(7) }).status).toBe('running')
    expect(due(reviewOf({ weeks, kept: mondayAfter(6) }))).toEqual({ kind: 'stalled', weeks: 5 })
    const climbing = Array.from({ length: 16 }, (_, i) => at(20 + i, 10))
    const keptAt12 = reviewOf({ weeks: climbing, kept: mondayAfter(12), blockWeeks: 4 })
    expect([keptAt12.status, keptAt12.keptWeek]).toEqual(['running', 5])
    expect(due(reviewOf({ weeks: Array.from({ length: 24 }, (_, i) => at(20 + i, 10)), kept: mondayAfter(12), blockWeeks: 12 }))).toEqual({ kind: 'length' })
  })
})
