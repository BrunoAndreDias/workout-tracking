import { describe, expect, it } from 'vitest'
import { cycle, date, REMO, SUPINO, trained } from '../../../domain/workoutFixtures.ts'
import { blockState } from '../index.ts'
import { BLOCK_A, BLOCK_B, BLOCKS_AB, MONDAY } from './blockFixtures.ts'

const nextDay = (plan: ReturnType<typeof cycle>, sessions: ReturnType<typeof trained>[], on: string) => blockState(plan, sessions, date(on)).nextDay.id

describe('the next Workout Day', () => {
  it('is the first day before any session of the plan', () => {
    expect(nextDay(cycle(null, BLOCKS_AB, 'A'), [trained('2026-10-01')], '2026-10-06')).toBe('a1')
  })

  it('is the day after the latest session’s day, wrapping after the last', () => {
    expect(nextDay(cycle(null, BLOCKS_AB, 'A'), [trained('2026-10-01', 'a2'), trained('2026-10-03', 'a1')], '2026-10-06')).toBe('a2')
    expect(nextDay(cycle(null, BLOCKS_AB, 'A'), [trained('2026-10-03', 'a3')], '2026-10-06')).toBe('a1')
  })

  it('ignores sessions after the date, and carries the rotation into a new block by the day’s place', () => {
    expect(nextDay(cycle(null, BLOCKS_AB, 'A'), [trained('2026-10-01', 'a1'), trained('2026-10-09', 'a2')], '2026-10-06')).toBe('a2')
    expect(nextDay(cycle(MONDAY, BLOCKS_AB, 'A'), [trained(MONDAY, 'a1'), trained('2026-10-13', 'a2')], '2026-10-19')).toBe('b3')
  })
})

describe('the block change', () => {
  it('on a block’s first week lists the Exercises that come in and those that go', () => {
    const state = blockState(cycle(MONDAY, BLOCKS_AB, 'A'), [trained(MONDAY), trained('2026-10-12')], date('2026-10-19'))
    expect(state.changes).toEqual({ entering: [REMO], leaving: [SUPINO] })
  })

  it('is none in any other week, or before the cycle moves', () => {
    expect(blockState(cycle(MONDAY, BLOCKS_AB, 'A'), [trained(MONDAY)], date('2026-10-12')).changes).toBe(null)
    expect(blockState(cycle(MONDAY, BLOCKS_AB, 'A'), [], date(MONDAY)).changes).toBe(null)
  })
})

describe('a light block', () => {
  it('is light when the current block is, and not otherwise', () => {
    const light = { ...BLOCK_B, light: true }
    const sessions = [trained(MONDAY), trained('2026-10-12')]
    expect(blockState(cycle(MONDAY, [BLOCK_A, light], 'A'), sessions, date('2026-10-19')).light).toBe(true)
    expect(blockState(cycle(MONDAY, [BLOCK_A, light], 'A'), sessions, date('2026-10-12')).light).toBe(false)
  })
})
