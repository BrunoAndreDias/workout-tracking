import { describe, expect, it } from 'vitest'
import { countedCardioMinutes } from './sessionCardio.ts'
import { session } from './workoutFixtures.ts'
import type { SessionCardio } from './workouts.ts'

const withCardio = (cardio: SessionCardio) => ({ ...session('s1', '2026-10-06', []), cardio })

describe('the minutes a session’s Cardio counts', () => {
  it('counts only when done at 1 minute or more', () => {
    expect(countedCardioMinutes(withCardio({ done: false, minutes: null, at: 0 }))).toBe(0)
    expect(countedCardioMinutes(withCardio({ done: false, minutes: 30, at: 0 }))).toBe(0)
    expect(countedCardioMinutes(withCardio({ done: true, minutes: 0, at: 0 }))).toBe(0)
    expect(countedCardioMinutes(withCardio({ done: true, minutes: 1, at: 0 }))).toBe(1)
    expect(countedCardioMinutes(session('s1', '2026-10-06', []))).toBe(0)
  })
})
