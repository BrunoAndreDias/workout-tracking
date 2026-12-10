import { describe, expect, it } from 'vitest'
import { nameKey, nameMatcher, resolveExercise } from './names.ts'
import { REMO, SUPINO } from './workoutFixtures.ts'

describe('names', () => {
  it('keys a name ignoring case and outer spaces', () => {
    expect(nameKey('  Supino INCLINADO ')).toBe('supino inclinado')
  })

  it('matches a name holding every word of the query, in any order and case', () => {
    const matches = nameMatcher(' GRIP  wide ')
    expect(matches('Wide-Grip Lat Pulldown')).toBe(true)
    expect(matches('Close-Grip Lat Pulldown')).toBe(false)
  })

  it('matches every name for a blank query', () => {
    expect(nameMatcher('   ')('Supino')).toBe(true)
  })
})

describe('resolveExercise tells why it names no Exercise', () => {
  const known = [{ id: SUPINO, name: 'Supino' }]

  it('finds a known name, ignoring case, or adds the new one under the new id', () => {
    expect(resolveExercise(known, ' supino ', REMO)).toEqual({ kind: 'resolved', exercises: known, id: SUPINO })
    expect(resolveExercise(known, ' Remo ', REMO)).toEqual({ kind: 'resolved', exercises: [...known, { id: REMO, name: 'Remo' }], id: REMO })
  })

  it('a blank name', () => {
    expect(resolveExercise(known, ' \t ', REMO)).toEqual({ kind: 'blank' })
  })

  it('a new name under an id already taken', () => {
    expect(resolveExercise(known, 'Remo', SUPINO)).toEqual({ kind: 'idTaken' })
  })
})
