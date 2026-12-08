import { describe, expect, it } from 'vitest'
import { parseRepRange } from './workouts.ts'
import type { PlannedExercise } from './workouts.ts'
import { parseExercises, parseWorkoutSessions } from './workoutStorage.ts'
import { resolveExercise } from './names.ts'
import { equipmentReducer, freshEquipment } from './equipment.ts'
import { parseEquipment } from './equipmentStorage.ts'
import { B, P, PUSH, SUPINO, created, day, done, ids, run, session, storedSessions } from './workoutFixtures.ts'

describe('the plan reducer refuses what the store would not read', () => {
  const plan = (edit: Partial<PlannedExercise>) => run([{ type: 'setPlannedExercise', planId: P, blockId: B, dayId: PUSH.id, planned: { ...PUSH.exercises[0], ...edit } }], created)

  it('takes 1 to 9999 sets and a rep range inside 1 to 9999', () => {
    expect(day(plan({ sets: 9999, reps: { min: 1, max: 9999 } })).exercises[0]).toMatchObject({ sets: 9999, reps: { min: 1, max: 9999 } })
  })

  it('refuses a Planned Exercise’s sets below 1, above 9999 or not whole', () => {
    for (const sets of [0, 10000, 2.5]) expect(plan({ sets })).toBe(created)
  })

  it('refuses a rep range below 1, above 9999, upside down or not whole', () => {
    for (const reps of [
      { min: 0, max: 8 },
      { min: 8, max: 10000 },
      { min: 8, max: 6 },
      { min: 6.5, max: 8 },
    ])
      expect(plan({ reps })).toBe(created)
  })
})

describe('one limit for the field, the store and the suggestion', () => {
  it('a rep range typed above 9999 does not parse', () => {
    expect(parseRepRange('8-9999')).toEqual({ min: 8, max: 9999 })
    expect(parseRepRange('8-10000')).toBeNull()
  })

  it('a stored set above 9999 kg makes the sessions unreadable', () => {
    const stored = (kg: number) => storedSessions([session('s1', '2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, kg)] }])])
    expect(parseWorkoutSessions(stored(9999))).not.toBeNull()
    expect(parseWorkoutSessions(stored(10000))).toBeNull()
  })

  it('the store reads an Exercise or Material name the way the reducer keeps it', () => {
    const typed = ' Elásticos  '
    const kept = resolveExercise([], typed, SUPINO)?.exercises[0].name
    const material = equipmentReducer(freshEquipment(), { type: 'addCustom', id: ids.material('mat:e'), name: typed }).custom[0].name
    expect(parseExercises({ version: 1, exercises: [{ id: SUPINO, name: typed }] })?.[0].name).toBe(kept)
    expect(parseEquipment({ ...freshEquipment(), version: 1, custom: [{ id: 'mat:e', name: typed }] })?.custom[0].name).toBe(material)
  })
})
