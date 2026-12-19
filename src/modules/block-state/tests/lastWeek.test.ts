import { describe, expect, it } from 'vitest'
import { addDays } from '../../../domain/dates.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { block, cycle, date, done, ids, planned, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { LoggedSet, SessionExercise, SetTarget, WorkoutSession } from '../../../domain/workouts.ts'
import { lastWeek } from '../index.ts'

const PULL = ids.exercise('ex-pull')

const DAYS = [
  { id: ids.day('d1'), name: 'd1', exercises: [planned(SQUAT, 'main'), planned(SUPINO, 'main'), planned(REMO, 'secondary'), planned(PULL, 'isolation')] },
  { id: ids.day('d2'), name: 'd2', exercises: [] },
  { id: ids.day('d3'), name: 'd3', exercises: [] },
] as const

const FIRST = date('2026-10-05')

const PLAN = cycle(FIRST, [block('A', 12, [...DAYS])], 'A')

const monday = (week: number): IsoDate => addDays(FIRST, 7 * (week - 1))

const TODAY = monday(4)

interface Lift {
  readonly id: ExerciseId
  readonly sets: readonly LoggedSet[]
  readonly target?: SetTarget
  readonly lowerLoad?: true
}

const week = (n: number, ...lifts: Lift[]): WorkoutSession => {
  const exercises: SessionExercise[] = lifts.map(({ id, sets, target, lowerLoad }) => ({ exerciseId: id, sets, ...(target && { target }), ...(lowerLoad && { lowerLoad }) }))
  return session(`w${n}`, monday(n), exercises)
}

const at = (kg: number, reps = 6): Lift['sets'] => [done(reps, kg, 2)]

const read = (...sessions: WorkoutSession[]) => lastWeek(PLAN, sessions, TODAY)

const compared = (result: ReturnType<typeof read>) => {
  if (result.kind !== 'compared') throw new Error(`expected a comparison, got ${result.kind}`)
  return result
}

describe('the Semana passada numbers', () => {
  it('says nothing before a training week has finished', () => {
    expect(read()).toEqual({ kind: 'none' })
    expect(lastWeek(PLAN, [week(4, { id: SUPINO, sets: at(100) })], TODAY)).toEqual({ kind: 'none' })
  })

  it('counts a fall from 5.0% below the previous Scored Week, and 4.9% as igual', () => {
    const result = compared(read(week(2, { id: SUPINO, sets: at(100) }, { id: SQUAT, sets: at(100) }), week(3, { id: SUPINO, sets: at(95) }, { id: SQUAT, sets: at(95.1) })))
    expect(result).toMatchObject({ fell: 1, rose: 0, same: 1, moves: [{ exerciseId: SUPINO, kind: 'fall', change: { kind: 'percent', by: 5 } }] })
  })

  it('counts any rise, listing it as a percent', () => {
    const result = compared(read(week(2, { id: SUPINO, sets: at(100) }, { id: SQUAT, sets: at(100) }), week(3, { id: SUPINO, sets: at(103) }, { id: SQUAT, sets: at(100.5) })))
    expect(result).toMatchObject({ fell: 0, rose: 2, moves: [{ exerciseId: SQUAT, change: { by: 1 } }, { exerciseId: SUPINO, change: { by: 3 } }] })
  })

  it('compares with the latest earlier week the Exercise was done and not light, skipping a light one', () => {
    const light: SetTarget = { kg: 50, reps: 6, rir: 4, light: true }
    const result = compared(read(week(1, { id: SUPINO, sets: at(100) }), week(2, { id: SUPINO, sets: at(50), target: light }), week(3, { id: SUPINO, sets: at(90) })))
    expect(result.moves).toMatchObject([{ exerciseId: SUPINO, kind: 'fall', change: { by: 10 } }])
  })

  it('compares with a Scored Week far back when the Exercise skipped the weeks between', () => {
    const result = compared(lastWeek(PLAN, [week(2, { id: SUPINO, sets: at(100) }), week(25, { id: SUPINO, sets: at(90) })], monday(26)))
    expect(result.moves).toMatchObject([{ exerciseId: SUPINO, kind: 'fall', change: { by: 10 } }])
  })

  it('leaves out an Exercise with no previous Scored Week', () => {
    expect(compared(read(week(3, { id: SUPINO, sets: at(100) })))).toMatchObject({ fell: 0, rose: 0, same: 0, moves: [] })
  })

  it('leaves out an Exercise not planned in the block', () => {
    const other = ids.exercise('ex-other')
    expect(compared(read(week(2, { id: other, sets: at(100) }), week(3, { id: other, sets: at(80) })))).toMatchObject({ fell: 0, moves: [] })
  })

  it('reads a week of only light sessions as a light week with no comparison', () => {
    const light: SetTarget = { kg: 50, reps: 6, rir: 4, light: true }
    expect(read(week(2, { id: SUPINO, sets: at(100) }), week(3, { id: SUPINO, sets: at(50), target: light }))).toEqual({ kind: 'light', week: monday(3) })
  })

  it('reads a light week with no previous Scored Week as light, not as nothing to compare', () => {
    const light: SetTarget = { kg: 50, reps: 6, rir: 4, light: true }
    expect(read(week(3, { id: SUPINO, sets: at(50), target: light }))).toEqual({ kind: 'light', week: monday(3) })
  })

  it('takes the Exercises of the block that week belonged to, on week 1 of the next block', () => {
    const plan = cycle(FIRST, [block('A', 2, [...DAYS]), block('B', 4, [{ ...DAYS[0], exercises: [planned(SUPINO, 'main')] }, DAYS[1], DAYS[2]])], 'A')
    const sessions = [week(1, { id: SQUAT, sets: at(100) }), week(2, { id: SQUAT, sets: at(80) })]
    expect(compared(lastWeek(plan, sessions, monday(3)))).toMatchObject({ fell: 1, moves: [{ exerciseId: SQUAT, kind: 'fall' }] })
  })

  it('in a partly light week leaves the lightened Exercises out', () => {
    const light: SetTarget = { kg: 50, reps: 6, rir: 4, light: true }
    const result = compared(read(week(2, { id: SUPINO, sets: at(100) }, { id: SQUAT, sets: at(100) }), week(3, { id: SUPINO, sets: at(50), target: light }, { id: SQUAT, sets: at(80) })))
    expect(result).toMatchObject({ fell: 1, moves: [{ exerciseId: SQUAT, kind: 'fall' }] })
  })
})

describe('a drop the plan caused', () => {
  const target = (kg: number, rir = 2): SetTarget => ({ kg, reps: 6, rir })

  it('after "Baixar carga" is shown as lowered, not as a fall', () => {
    const result = compared(read(week(2, { id: SUPINO, sets: at(100), target: target(100) }), week(3, { id: SUPINO, sets: at(80), target: target(100), lowerLoad: true })))
    expect(result).toMatchObject({ fell: 0, lowered: 1, moves: [{ exerciseId: SUPINO, kind: 'lowered' }] })
  })

  it('when the week started from a lower target load', () => {
    const result = compared(read(week(2, { id: SUPINO, sets: at(100), target: target(100) }), week(3, { id: SUPINO, sets: at(90), target: target(90) })))
    expect(result).toMatchObject({ fell: 0, lowered: 1 })
  })

  it('when the week started from a different RIR Target, such as after a new Nível', () => {
    const result = compared(read(week(2, { id: SUPINO, sets: at(100), target: target(100, 2) }), week(3, { id: SUPINO, sets: at(90), target: target(100, 3) })))
    expect(result).toMatchObject({ fell: 0, lowered: 1 })
  })

  it('is a fall when the targets did not move and the lifter did less', () => {
    const result = compared(read(week(2, { id: SUPINO, sets: at(100), target: target(100) }), week(3, { id: SUPINO, sets: at(90), target: target(100) })))
    expect(result).toMatchObject({ fell: 1, lowered: 0 })
  })
})

describe('a bodyweight Exercise', () => {
  const reps = (n: number, kg: number | null = null): Lift['sets'] => [done(n, kg, 0)]

  const fell = (before: Lift['sets'], now: Lift['sets']) => compared(read(week(2, { id: PULL, sets: before }), week(3, { id: PULL, sets: now }))).moves[0]

  it('falls on a lower load, read in kg', () => {
    expect(fell(reps(8, 10), reps(8))).toMatchObject({ kind: 'fall', change: { kind: 'kg', by: -10 } })
  })

  it('falls on the same load with reps plus RIR at least 5% and at least 1 rep lower, read in reps', () => {
    expect(fell(reps(10), reps(8))).toMatchObject({ kind: 'fall', change: { kind: 'reps', by: -2 } })
    expect(fell(reps(20), reps(19))).toMatchObject({ kind: 'fall', change: { kind: 'reps', by: -1 } })
  })

  it('does not fall on less than 5% fewer reps', () => {
    expect(fell(reps(21), reps(20))).toBeUndefined()
  })

  it('rises on a heavier load or more reps', () => {
    expect(fell(reps(8), reps(8, 2.5))).toMatchObject({ kind: 'rise', change: { kind: 'kg', by: 2.5 } })
    expect(fell(reps(8), reps(10))).toMatchObject({ kind: 'rise', change: { kind: 'reps', by: 2 } })
  })
})
