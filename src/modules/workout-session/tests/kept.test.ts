import { describe, expect, it } from 'vitest'
import { block, cycle, ids, pending, PEITO, planned, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { WorkoutDay, WorkoutSession } from '../../../domain/workouts.ts'
import { dayNameOf, originOf, plannedOf } from '../keptPlan.ts'

const kept = { role: 'secondary', sets: 3, reps: { min: 8, max: 10 } } as const
const edited: WorkoutDay = { ...PEITO, name: 'Peito B', exercises: [planned(SUPINO, 'isolation', 2)] }
const plans = [cycle(null, [block('b', 8, [edited, { id: ids.day('d2'), name: 'Dia 2', exercises: [] }, { id: ids.day('d3'), name: 'Dia 3', exercises: [] }])], 'b')]
const originIn = (s: WorkoutSession) => originOf(s, plans)

describe('the origin of a session', () => {
  it('is free with no Workout Day, a kept day with its name, and a legacy day read from the plan as it stands', () => {
    expect(originIn(session('s1', '2026-10-06', []))).toEqual({ kind: 'free' })
    expect(originIn({ ...session('s2', '2026-10-06', [], PEITO.id), dayName: 'Peito' })).toEqual({ kind: 'day', workoutDayId: PEITO.id, dayName: 'Peito' })
    expect(originIn(session('s3', '2026-10-06', [], PEITO.id))).toEqual({ kind: 'legacyDay', workoutDayId: PEITO.id, day: edited })
    expect(originIn(session('s4', '2026-10-06', [], 'gone'))).toEqual({ kind: 'legacyDay', workoutDayId: ids.day('gone'), day: undefined })
  })
})

describe('the plan a session Exercise started with', () => {
  const fromDay = originIn({ ...session('s1', '2026-10-06', [], PEITO.id), dayName: 'Peito' })
  const legacy = originIn(session('s2', '2026-10-06', [], PEITO.id))

  it('is the one it kept, over the day as it stands and when the day is gone', () => {
    const exercise = { exerciseId: SUPINO, sets: [pending(8, 60)], planned: kept }
    expect(plannedOf(fromDay, exercise)).toEqual(kept)
    expect(plannedOf(legacy, exercise)).toEqual(kept)
    expect(plannedOf(originIn(session('s3', '2026-10-06', [], 'gone')), exercise)).toEqual(kept)
  })

  it('is none for an Exercise added during a session that kept its plan, though the day plans it now', () => {
    expect(plannedOf(fromDay, { exerciseId: SUPINO, sets: [pending(8, 60)] })).toBeNull()
  })

  it('falls back to the day as it stands for a session saved before it kept one', () => {
    expect(plannedOf(legacy, { exerciseId: SUPINO, sets: [pending(8, 60)] })).toEqual(edited.exercises[0])
  })

  it('is none for an Exercise the day does not plan, or in a free session', () => {
    expect(plannedOf(legacy, { exerciseId: REMO, sets: [] })).toBeNull()
    expect(plannedOf(originIn(session('s3', '2026-10-06', [])), { exerciseId: SQUAT, sets: [] })).toBeNull()
  })
})

describe('the day name of a session', () => {
  it('is the name it kept, over the day as it stands and when the day is gone', () => {
    expect(dayNameOf(originIn({ ...session('s1', '2026-10-06', [], PEITO.id), dayName: 'Peito' }))).toBe('Peito')
    expect(dayNameOf(originIn({ ...session('s2', '2026-10-06', [], 'gone'), dayName: 'Push' }))).toBe('Push')
  })

  it('falls back to the day as it stands for a session saved before it kept one', () => {
    expect(dayNameOf(originIn(session('s1', '2026-10-06', [], PEITO.id)))).toBe('Peito B')
  })

  it('is none for a blank session, or one that kept no name and whose day is gone', () => {
    expect(dayNameOf(originIn(session('s1', '2026-10-06', [])))).toBeNull()
    expect(dayNameOf(originIn(session('s2', '2026-10-06', [], 'gone')))).toBeNull()
  })
})
