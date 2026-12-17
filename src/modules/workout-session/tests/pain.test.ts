import { describe, expect, it } from 'vitest'
import { pending, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { SessionChange } from '../sessionChange.ts'
import { log, on, S1 } from './sessionFixtures.ts'

const start = on([{ exerciseId: SUPINO, sets: [pending(8, 60), pending(8, 60)] }])
const at = { sessionId: S1, exerciseId: SUPINO }
const pain = (score: number | null): SessionChange => ({ type: 'setExercisePain', ...at, pain: score })
const lower: SessionChange = { type: 'lowerLoadAfterPain', ...at }
const exercise = (changes: readonly SessionChange[]) => log(start, changes).exercises[0]

describe('the pain score of an Exercise', () => {
  it('is set before any set is done, and keeps the sets as they were', () => {
    expect(exercise([pain(6)])).toEqual({ ...start.exercises[0], pain: 6 })
  })

  it('stores 0 as logged with no pain, and clearing it removes the key', () => {
    expect(exercise([pain(0)]).pain).toBe(0)
    expect(exercise([pain(6), pain(null)])).not.toHaveProperty('pain')
  })

  it('keeps the lower-load mark while the score stays above 5, and drops it when the score falls to 5 or is cleared', () => {
    expect(exercise([pain(7), lower, pain(8)]).lowerLoad).toBe(true)
    expect(exercise([pain(7), lower, pain(5)])).not.toHaveProperty('lowerLoad')
    expect(exercise([pain(7), lower, pain(null)])).not.toHaveProperty('lowerLoad')
  })
})
