import { describe, expect, it } from 'vitest'
import { knownNames, nameLookup, parseRepRange, planExerciseIds, sessionExerciseIds, unknownExerciseId } from './workouts.ts'
import { PEITO, REMO, SQUAT, SUPINO, block, cycle, exerciseRun, session, trained } from './workoutFixtures.ts'

describe('parseRepRange', () => {
  it.each([
    ['8-12', { min: 8, max: 12 }],
    [' 8 – 12 ', { min: 8, max: 12 }],
    ['6 a 8', { min: 6, max: 8 }],
    ['10', { min: 10, max: 10 }],
    ['12-8', null],
    ['8-', null],
    ['0', null],
    ['', null],
  ])('reads "%s"', (text, expected) => {
    expect(parseRepRange(text)).toEqual(expected)
  })
})

describe('an Exercise’s name by its id', () => {
  const exercises = [{ id: SUPINO, name: 'Supino' }]

  it('is missing, not a label, for an id the list does not hold', () => {
    expect(nameLookup(exercises)(SUPINO)).toBe('Supino')
    expect(nameLookup(exercises)(REMO)).toBeUndefined()
  })

  it('throws for an id the load already proved known', () => {
    expect(knownNames(exercises)(SUPINO)).toBe('Supino')
    expect(() => knownNames(exercises)(REMO)).toThrow(`Unknown Exercise ${REMO}`)
  })
})

describe('the first stored reference to an Exercise the list does not hold', () => {
  const exercises = [{ id: SUPINO, name: 'Supino' }, { id: REMO, name: 'Remo' }]
  const peito = block('b1', 4, [PEITO, PEITO, PEITO])
  const plan = cycle(null, [peito], 'b1')

  it('is none when every planned and logged Exercise is stored', () => {
    expect(unknownExerciseId(exercises, planExerciseIds([plan]))).toBeUndefined()
    expect(unknownExerciseId(exercises, sessionExerciseIds([session('s1', '2026-10-01', [{ exerciseId: SUPINO, sets: [] }])]))).toBeUndefined()
  })

  it('names a session’s missing Exercise, and a plan’s, a run’s included', () => {
    const onSquat = cycle(null, [{ ...peito, runs: [...peito.runs, exerciseRun(SQUAT, null, '2026-10-01')] }], 'b1')
    expect(unknownExerciseId(exercises, sessionExerciseIds([trained('2026-10-01')]))).toBe(SQUAT)
    expect(unknownExerciseId(exercises, planExerciseIds([onSquat]))).toBe(SQUAT)
    expect(unknownExerciseId([], planExerciseIds([plan]))).toBe(SUPINO)
  })
})
