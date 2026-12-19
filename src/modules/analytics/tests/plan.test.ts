import { describe, expect, it } from 'vitest'
import { date, session, newerVersion } from '../../../domain/workoutFixtures.ts'
import { chartRows } from '../index.ts'
import { BENCH, benchSet, PLAN, PULL, RDL, rowsOf } from './fixtures.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'

describe('chartRows: planned sets', () => {
  it('lists the sets each week starts with, from the Training Block the week fell in, cut to two thirds and marked light in a Light Week', () => {
    const { planned } = rowsOf([session('s1', '2026-10-06', [benchSet(8, 60)]), session('s2', '2026-10-13', [benchSet(8, 60)])], '2026-10-21')
    expect(planned.filter((p) => p.exerciseId === BENCH).map((p) => [p.week, p.sets, p.light])).toEqual([
      ['2026-10-05', 4, false],
      ['2026-10-12', 3, true],
      ['2026-10-19', 1, true],
    ])
  })

  it('cuts only the Exercises an early light week ticked, and marks only their rows light', () => {
    const early = { ...PLAN, earlyLight: [{ from: date('2026-10-05'), exerciseIds: [RDL] }] }
    const { planned } = rowsOf([session('s1', '2026-10-06', [benchSet(8, 60)])], '2026-10-07', early)
    expect(planned.map((p) => [p.exerciseId, p.sets, p.light])).toEqual([
      [BENCH, 4, false],
      [RDL, 2, true],
      [PULL, 2, false],
    ])
  })

  it('cuts every Exercise of a whole early light week', () => {
    const early = { ...PLAN, earlyLight: [{ from: date('2026-10-05'), exerciseIds: null }] }
    expect(rowsOf([], '2026-10-07', early).planned.map((p) => [p.sets, p.light])).toEqual([[3, true], [2, true], [1, true]])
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
    expect(chartRows({ exercises: null, workoutPlans: null, workoutSessions: null }, date('2026-10-21'))).toEqual({ sets: [], muscles: [], pains: [], sessions: [], planned: [], exercises: [] })
  })

  it('reads empty stored text as an absent store, as Treino does', () => {
    expect(chartRows({ exercises: '', workoutPlans: '', workoutSessions: '' }, date('2026-10-21')).sessions).toEqual([])
  })

  it('refuses a stored document its parser rejects, rather than charting part of it', () => {
    expect(() => chartRows({ exercises: null, workoutPlans: null, workoutSessions: JSON.stringify({ version: newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), sessions: [] }) }, date('2026-10-21'))).toThrow('Workout Sessions')
  })

  it('reads plans of a version Treino no longer converts as no plan, as Treino does', () => {
    const rows = chartRows({ exercises: null, workoutPlans: JSON.stringify({ version: 4, plans: [{ id: 'x' }], activePlanId: 'x' }), workoutSessions: null }, date('2026-10-21'))
    expect(rows.planned).toEqual([])
  })
})
