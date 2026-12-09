import { describe, expect, it } from 'vitest'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from './equipmentStorage.ts'
import { EXERCISES_SCHEMA_VERSION, parseExercises } from './workoutStorage.ts'

const exercises = (...names: string[]) => ({ version: EXERCISES_SCHEMA_VERSION, exercises: names.map((name, i) => ({ id: `e${i + 1}`, name })) })
const equipment = (custom: string[], gyms: string[]) => ({
  version: EQUIPMENT_SCHEMA_VERSION,
  custom: custom.map((name, i) => ({ id: `mat:m${i + 1}`, name })),
  gyms: gyms.map((name, i) => ({ id: `g${i + 1}`, name, has: [] })),
  activeGymId: null,
  needs: {},
})

describe('a stored Exercise name', () => {
  it('reads trimmed, and blank as `Exercício <n>`, skipping a name another Exercise has', () => {
    expect(parseExercises(exercises('  ', ' Supino ', 'Exercício 1'))?.map((e) => e.name)).toEqual(['Exercício 2', 'Supino', 'Exercício 1'])
  })

  it('that clashes with an earlier one ignoring case reads with a suffix no other Exercise has', () => {
    expect(parseExercises(exercises('Supino', ' supino', 'SUPINO', 'supino (2)'))?.map((e) => e.name)).toEqual(['Supino', 'supino (3)', 'SUPINO (4)', 'supino (2)'])
  })

  it('keeps the id of every Exercise it renames', () => {
    expect(parseExercises(exercises('', 'Remo', 'remo'))?.map((e) => e.id)).toEqual(['e1', 'e2', 'e3'])
  })

  it('still refuses two Exercises with one id', () => {
    expect(parseExercises({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: 'Supino' }, { id: 'e1', name: 'Remo' }] })).toBeNull()
  })
})

describe('a stored Material or Local name', () => {
  it('reads own Material trimmed, blank as `Material <n>`, and a clash with built-in or earlier Material with a suffix', () => {
    expect(parseEquipment(equipment([' ', ' Elásticos ', 'barra', 'elásticos'], []))?.custom.map((c) => c.name)).toEqual(['Material 1', 'Elásticos', 'barra (2)', 'elásticos (2)'])
  })

  it('reads a Local trimmed and blank as `Local <n>`, and leaves two Locals one name, as the reducer does', () => {
    expect(parseEquipment(equipment([], [' Casa ', '', 'casa', 'Local 2']))?.gyms.map((g) => g.name)).toEqual(['Casa', 'Local 3', 'casa', 'Local 2'])
  })
})
