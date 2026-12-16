import { describe, expect, it } from 'vitest'
import { cycle, date, REMO, SUPINO, trained } from '../../../domain/workoutFixtures.ts'
import { blockState } from '../index.ts'
import { BLOCK_A, BLOCK_B, BLOCKS_AB, MONDAY } from './blockFixtures.ts'

const changes = (plan: ReturnType<typeof cycle>, sessions: ReturnType<typeof trained>[], on: string) => {
  const { position } = blockState(plan, sessions, date(on))
  return position.kind === 'inBlock' ? position.entered?.changes ?? null : null
}

const nextDay = (plan: ReturnType<typeof cycle>, sessions: ReturnType<typeof trained>[], on: string) => blockState(plan, sessions, date(on)).nextDay.id

describe('the next Workout Day', () => {
  it('before the Cycle Start is a day of the start block, not of the first', () => {
    expect(nextDay(cycle('2026-10-12', BLOCKS_AB, 'B'), [], MONDAY)).toBe('b1')
  })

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
    expect(changes(cycle(MONDAY, BLOCKS_AB, 'A'), [trained(MONDAY), trained('2026-10-12')], '2026-10-19')).toEqual({ entering: [REMO], leaving: [SUPINO] })
  })

  it('is none in any other week, or before the cycle moves', () => {
    expect(changes(cycle(MONDAY, BLOCKS_AB, 'A'), [trained(MONDAY)], '2026-10-12')).toBe(null)
    expect(changes(cycle(MONDAY, BLOCKS_AB, 'A'), [], MONDAY)).toBe(null)
  })
})

describe('a light block', () => {
  it('is light when the current block is, and not otherwise', () => {
    const light = { ...BLOCK_B, light: true }
    const sessions = [trained(MONDAY), trained('2026-10-12')]
    expect(blockState(cycle(MONDAY, [BLOCK_A, light], 'A'), sessions, date('2026-10-19')).light).toBe(true)
    expect(blockState(cycle(MONDAY, [BLOCK_A, light], 'A'), sessions, date('2026-10-12')).light).toBe(false)
  })

  it('before the Cycle Start is the start block’s, and with none the first block’s', () => {
    const light = { ...BLOCK_B, light: true }
    expect(blockState(cycle('2026-10-12', [BLOCK_A, light], 'B'), [], date(MONDAY)).light).toBe(true)
    expect(blockState(cycle(null, [light, BLOCK_A], 'A'), [], date(MONDAY)).light).toBe(true)
  })
})
