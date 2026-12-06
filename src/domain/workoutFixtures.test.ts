import { describe, expect, it } from 'vitest'
import { at, date, ids } from './workoutFixtures.ts'

describe('fixture brands', () => {
  it('throws on a value the app could never hold', () => {
    expect(() => date('2026-02-30')).toThrow()
    expect(() => at('2026-02-30T18:00:00')).toThrow()
    expect(() => at('2026-02-28 18:00')).toThrow()
    expect(() => ids.plan('')).toThrow()
    expect(() => ids.material('elasticos')).toThrow()
  })
})
