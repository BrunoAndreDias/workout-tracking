import { describe, expect, it } from 'vitest'
import { date, session, newerVersion } from '../../../domain/workoutFixtures.ts'
import { chartRows } from '../index.ts'
import { BENCH, benchSet, rowsOf } from './fixtures.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'

describe('chartRows: planned sets', () => {
  it('lists the sets the plan asked for each week, from the Training Block the week fell in', () => {
    const { planned } = rowsOf([session('s1', '2026-10-06', [benchSet(8, 60)]), session('s2', '2026-10-13', [benchSet(8, 60)])], '2026-10-21')
    expect(planned.filter((p) => p.exerciseId === BENCH).map((p) => [p.week, p.sets, p.light])).toEqual([
      ['2026-10-05', 4, false],
      ['2026-10-12', 4, false],
      ['2026-10-19', 2, true],
    ])
  })

  it('lists no planned sets before the plan was started', () => {
    expect(rowsOf([], '2026-10-01').planned).toEqual([])
  })
})

describe('chartRows: Exercises', () => {
  it('lists each Exercise, whether it comes from the catalog and whether a plan has it as Principal', () => {
    expect(rowsOf([]).exercises.map((e) => [e.name, e.catalog, e.principal])).toEqual([
      ['Flat Barbell Bench Press', true, true],
      ['Barbell Romanian Deadlifts', true, false],
      ['Pull-Ups', true, false],
      ['Prancha com peso', false, false],
    ])
  })
})

describe('chartRows: stored documents', () => {
  it('gives empty rows when nothing is stored yet', () => {
    expect(chartRows({ exercises: undefined, workoutPlans: undefined, workoutSessions: undefined }, date('2026-10-21'))).toEqual({ sets: [], muscles: [], sessions: [], planned: [], exercises: [] })
  })

  it('refuses a stored document its parser rejects, rather than charting part of it', () => {
    expect(() => chartRows({ exercises: undefined, workoutPlans: undefined, workoutSessions: { version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [] } }, date('2026-10-21'))).toThrow('Workout Sessions')
  })

  it('reads plans of a version Treino no longer converts as no plan, as Treino does', () => {
    const rows = chartRows({ exercises: undefined, workoutPlans: { version: 4, plans: [{ id: 'x' }], activePlanId: 'x' }, workoutSessions: undefined }, date('2026-10-21'))
    expect(rows.planned).toEqual([])
  })
})
