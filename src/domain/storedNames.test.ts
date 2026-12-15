import { describe, expect, it } from 'vitest'
import { EXERCISES_SCHEMA_VERSION, parseExercises } from './workoutStorage.ts'
import { STORED_RULES } from './storedRead.ts'
import { readValue } from './workoutFixtures.ts'

const exercises = (...names: string[]) => ({ version: EXERCISES_SCHEMA_VERSION, exercises: names.map((name, i) => ({ id: `e${i + 1}`, name })) })
describe('a stored Exercise name', () => {
  it('reads trimmed, and blank as `Exercício <n>`, skipping a name another Exercise has', () => {
    expect(readValue(parseExercises(exercises('  ', ' Supino ', 'Exercício 1'))).map((e) => e.name)).toEqual(['Exercício 2', 'Supino', 'Exercício 1'])
  })

  it('that clashes with an earlier one ignoring case reads with a suffix no other Exercise has', () => {
    expect(readValue(parseExercises(exercises('Supino', ' supino', 'SUPINO', 'supino (2)'))).map((e) => e.name)).toEqual(['Supino', 'supino (3)', 'SUPINO (4)', 'supino (2)'])
  })

  it('keeps the id of every Exercise it renames', () => {
    expect(readValue(parseExercises(exercises('', 'Remo', 'remo'))).map((e) => e.id)).toEqual(['e1', 'e2', 'e3'])
  })

  it('still refuses two Exercises with one id', () => {
    expect(parseExercises({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: 'Supino' }, { id: 'e1', name: 'Remo' }] })).toEqual({ kind: 'refused', rule: STORED_RULES.shape })
  })
})
