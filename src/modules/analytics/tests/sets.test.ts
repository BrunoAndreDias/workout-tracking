import { describe, expect, it } from 'vitest'
import { date, done, pending, session } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { chartRows } from '../index.ts'
import { BENCH, benchSet, PLANK, PULL, RDL, rowsOf } from './fixtures.ts'

describe('chartRows: one row per done Logged Set', () => {
  it('counts done sets and leaves pending ones out', () => {
    const { sets } = rowsOf([session('s1', '2026-10-06', [{ exerciseId: BENCH, sets: [done(8, 60, 2), pending(8, 60), pending(null, null)] }])])
    expect(sets).toEqual([expect.objectContaining({ exerciseId: BENCH, exercise: 'Flat Barbell Bench Press', kg: 60, reps: 8, rir: 2, catalog: true })])
  })

  it('counts a set stored before done sets existed as done when it has reps', () => {
    const legacy = { version: 2, sessions: [{ id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [{ exerciseId: BENCH, sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: null }] }] }] }
    const { sets } = chartRows({ exercises: JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: BENCH, name: 'Flat Barbell Bench Press' }] }), workoutPlans: null, workoutSessions: JSON.stringify(legacy) }, date('2026-10-21'))
    expect(sets.map((s) => [s.kg, s.reps, s.rir])).toEqual([[60, 8, null]])
  })

  it('estimates the 1RM with Epley, adding the reps in reserve to the reps done', () => {
    const { sets } = rowsOf([session('s1', '2026-10-06', [{ exerciseId: BENCH, sets: [done(5, 100, 1), done(5, 100)] }])])
    expect(sets.map((s) => s.oneRepMax)).toEqual([120, 100 * (1 + 5 / 30)])
  })

  it('reads each set’s resolved RIR, its own winning over its Exercise’s, for the row and the 1RM', () => {
    const { sets } = rowsOf([session('s1', '2026-10-06', [{ exerciseId: BENCH, sets: [done(5, 100), done(5, 100, 0)], rir: 1 }])])
    expect(sets.map((s) => [s.rir, s.oneRepMax])).toEqual([[1, 120], [0, 100 * (1 + 5 / 30)]])
  })

  it('writes one pain row per session Exercise with a score, 0 and no done set included, never one per set', () => {
    const { pains, sets } = rowsOf([
      session('s1', '2026-10-06', [{ exerciseId: BENCH, sets: [done(5, 100), done(5, 100)], pain: 6 }, { exerciseId: PULL, sets: [done(10, null)] }]),
      session('s2', '2026-10-12', [{ exerciseId: BENCH, sets: [pending(5, 100)], pain: 0 }]),
    ])
    expect(sets).toHaveLength(3)
    expect(pains).toEqual([
      { sessionId: 's1', date: '2026-10-06', week: '2026-10-05', exerciseId: BENCH, exercise: 'Flat Barbell Bench Press', pain: 6 },
      { sessionId: 's2', date: '2026-10-12', week: '2026-10-12', exerciseId: BENCH, exercise: 'Flat Barbell Bench Press', pain: 0 },
    ])
  })

  it('gives a bodyweight set no kg and no 1RM', () => {
    const { sets } = rowsOf([session('s1', '2026-10-06', [{ exerciseId: PULL, sets: [done(10, null, 2)] }])])
    expect(sets).toEqual([expect.objectContaining({ kg: null, reps: 10, oneRepMax: null })])
  })

  it('puts a set in the training week of its Monday, so Sunday and the next Monday fall in different weeks', () => {
    const { sets } = rowsOf([session('s1', '2026-10-11', [benchSet(8, 60)]), session('s2', '2026-10-12', [benchSet(8, 60)])])
    expect(sets.map((s) => [s.date, s.week])).toEqual([
      ['2026-10-11', '2026-10-05'],
      ['2026-10-12', '2026-10-12'],
    ])
  })

  it('takes the Workout Day name and the Role from the plan, and leaves both out for an Exercise added by hand or a blank session', () => {
    const { sets } = rowsOf([session('s1', '2026-10-06', [benchSet(8, 60), { exerciseId: PLANK, sets: [done(12, 10)] }], 'a1'), session('s2', '2026-10-08', [benchSet(8, 60)])])
    expect(sets.map((s) => [s.day, s.role])).toEqual([
      ['Upper', 'main'],
      ['Upper', null],
      [null, null],
    ])
  })

  it('takes the Workout Day name and the Role the session kept at its start over the plan as it stands, even once the day is gone', () => {
    const kept = { ...benchSet(8, 60), planned: { role: 'secondary', sets: 3, reps: { min: 8, max: 10 } } } as const
    const edited = { ...session('s1', '2026-10-06', [kept, { exerciseId: PLANK, sets: [done(12, 10)] }], 'a1'), dayName: 'Push' }
    const gone = { ...session('s2', '2026-10-08', [kept], 'gone'), dayName: 'Lower A' }
    const { sets, sessions } = rowsOf([edited, gone])
    expect(sets.map((s) => [s.day, s.role])).toEqual([
      ['Push', 'secondary'],
      ['Push', null],
      ['Lower A', 'secondary'],
    ])
    expect(sessions.map((s) => s.day)).toEqual(['Push', 'Lower A'])
  })

  it('leaves out the Role of an Exercise added by hand to a session that kept its plan, though the day plans it now', () => {
    const kept = { ...benchSet(8, 60), planned: { role: 'main', sets: 4, reps: { min: 6, max: 8 } } } as const
    const added = { exerciseId: RDL, sets: [done(10, 80)] }
    const { sets } = rowsOf([{ ...session('s1', '2026-10-06', [kept, added], 'a1'), dayName: 'Upper' }])
    expect(sets.map((s) => [s.exerciseId, s.role])).toEqual([
      [BENCH, 'main'],
      [RDL, null],
    ])
  })

  it('keeps the RIR Target the session aimed at, a light block’s included, and none when the session kept none', () => {
    const aimed = { exerciseId: BENCH, sets: [done(8, 60, 3)], target: { kg: 60, reps: 8, rir: 3, rirMax: 4, light: true as const } }
    const { sets } = rowsOf([session('s1', '2026-10-06', [aimed]), session('s2', '2026-10-08', [benchSet(8, 60)])])
    expect(sets.map((s) => s.rirTarget)).toEqual([{ min: 3, max: 4, light: true }, null])
  })
})

describe('chartRows: muscle rows', () => {
  it('gives every done set a row for each group its catalog Exercise works, in full for a primary muscle and half for another, and leaves own Exercises out', () => {
    const { muscles, sets } = rowsOf([session('s1', '2026-10-06', [{ exerciseId: RDL, sets: [done(8, 80), done(8, 80)] }, { exerciseId: PLANK, sets: [done(12, 10)] }])])
    const rdlSet = [['hamstrings', 1], ['forearms', 0.5], ['glutes', 1]]
    expect(muscles.map((m) => [m.muscle, m.sets])).toEqual([...rdlSet, ...rdlSet])
    expect(sets.find((s) => s.exerciseId === PLANK)?.catalog).toBe(false)
  })
})

describe('chartRows: sessions', () => {
  it('lists a cardio-only session for consistency without making it a set', () => {
    const cardio = { ...session('s1', '2026-10-06', []), cardio: { done: true as const, minutes: 30, at: 0 } }
    const rows = rowsOf([cardio, session('s2', '2026-10-07', [{ exerciseId: BENCH, sets: [pending(8, 60)] }])])
    expect(rows.sets).toEqual([])
    expect(rows.muscles).toEqual([])
    expect(rows.sessions).toEqual([{ sessionId: 's1', date: '2026-10-06', week: '2026-10-05', day: null, doneSets: 0, cardioMinutes: 30 }])
  })
})
