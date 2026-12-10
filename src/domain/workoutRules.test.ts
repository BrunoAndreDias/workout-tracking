import { describe, expect, it } from 'vitest'
import { parseRepRange } from './workouts.ts'
import { EXERCISES_SCHEMA_VERSION, parseExercises, parseWorkoutSessions } from './workoutStorage.ts'
import { resolveExercise } from './names.ts'
import { freshEquipment } from './equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from './equipmentStorage.ts'
import { SUPINO, done, ids, material, session, storedSessions } from './workoutFixtures.ts'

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
    const resolved = resolveExercise([], typed, SUPINO)
    const kept = resolved.kind === 'resolved' ? resolved.exercises[0].name : resolved.kind
    const own = material({ type: 'addCustom', id: ids.material('mat:e'), name: typed }).custom[0].name
    expect(parseExercises({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: SUPINO, name: typed }] })?.[0].name).toBe(kept)
    expect(parseEquipment({ ...freshEquipment(), version: EQUIPMENT_SCHEMA_VERSION, custom: [{ id: 'mat:e', name: typed }] })?.custom[0].name).toBe(own)
  })
})
