import { describe, expect, it } from 'vitest'
import { parseRepRange } from './workouts.ts'
import { EXERCISES_SCHEMA_VERSION, parseExercises } from './workoutStorage.ts'
import { resolveExercise } from './names.ts'
import { readValue, SUPINO } from './workoutFixtures.ts'

describe('one limit for the field, the store and the suggestion', () => {
  it('a rep range typed above 9999 does not parse', () => {
    expect(parseRepRange('8-9999')).toEqual({ min: 8, max: 9999 })
    expect(parseRepRange('8-10000')).toBeNull()
  })

  it('the store reads an Exercise name the way the reducer keeps it', () => {
    const typed = ' Elásticos  '
    const resolved = resolveExercise([], typed, SUPINO)
    const kept = resolved.kind === 'resolved' ? resolved.exercises[0].name : resolved.kind
    expect(readValue(parseExercises({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: SUPINO, name: typed }] }))[0].name).toBe(kept)
  })
})
