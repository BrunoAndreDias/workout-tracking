import { describe, expect, it } from 'vitest'
import { block, cycle, ids, pending, PEITO, planned, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { WorkoutDay } from '../../../domain/workouts.ts'
import { dayNameOf, plannedOf } from '../keptPlan.ts'

const kept = { role: 'secondary', sets: 3, reps: { min: 8, max: 10 } } as const
const edited: WorkoutDay = { ...PEITO, name: 'Peito B', exercises: [planned(SUPINO, 'isolation', 2)] }
const plans = [cycle(null, [block('b', 8, [edited, { id: ids.day('d2'), name: 'Dia 2', exercises: [] }, { id: ids.day('d3'), name: 'Dia 3', exercises: [] }])], 'b')]

describe('the plan a session Exercise started with', () => {
  it('is the one it kept, over the day as it stands and when the day is gone', () => {
    const exercise = { exerciseId: SUPINO, sets: [pending(8, 60)], planned: kept }
    expect(plannedOf(exercise, edited)).toEqual(kept)
    expect(plannedOf(exercise, undefined)).toEqual(kept)
  })

  it('falls back to the day as it stands for a session saved before it kept one', () => {
    expect(plannedOf({ exerciseId: SUPINO, sets: [pending(8, 60)] }, edited)).toEqual(edited.exercises[0])
  })

  it('is none for an Exercise the day does not plan, or with no day', () => {
    expect(plannedOf({ exerciseId: REMO, sets: [] }, edited)).toBeNull()
    expect(plannedOf({ exerciseId: SQUAT, sets: [] }, undefined)).toBeNull()
  })
})

describe('the day name of a session', () => {
  it('is the name it kept, over the day as it stands and when the day is gone', () => {
    expect(dayNameOf({ ...session('s1', '2026-10-06', [], PEITO.id), dayName: 'Peito' }, plans)).toBe('Peito')
    expect(dayNameOf({ ...session('s2', '2026-10-06', [], 'gone'), dayName: 'Push' }, plans)).toBe('Push')
  })

  it('falls back to the day as it stands for a session saved before it kept one', () => {
    expect(dayNameOf(session('s1', '2026-10-06', [], PEITO.id), plans)).toBe('Peito B')
  })

  it('is none for a blank session, or one that kept no name and whose day is gone', () => {
    expect(dayNameOf(session('s1', '2026-10-06', []), plans)).toBeNull()
    expect(dayNameOf(session('s2', '2026-10-06', [], 'gone'), plans)).toBeNull()
  })
})
