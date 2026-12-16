import { describe, expect, it } from 'vitest'
import { addDays } from '../../../domain/dates.ts'
import { block, cycle, date, REMO, SUPINO, trained } from '../../../domain/workoutFixtures.ts'
import type { PlanOf } from '../../../domain/workouts.ts'
import { blockState, lightWeeksOf, startingSets } from '../index.ts'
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

const weekMondays = (count: number): string[] => Array.from({ length: count }, (_, i) => addDays(date(MONDAY), 7 * i))

const lightWeeks = (blocks: PlanOf<'ulf'>['blocks'], weeks: number, skipped: readonly number[] = []) => {
  const plan = cycle(MONDAY, blocks, blocks[0].id)
  const mondays = weekMondays(weeks)
  const sessions = mondays.flatMap((on, i) => (skipped.includes(i + 1) ? [] : [trained(on)]))
  return mondays.map((on) => {
    const now = blockState(plan, sessions, date(on))
    return now.light ? 'L' : now.nextLight ? 'n' : '.'
  }).join('')
}

const twelveWeeks = (lightEvery: number | null) => ({ ...block('A', 12, BLOCK_A.days), lightEvery })

describe('a Light Week', () => {
  it('comes on every week of the block that is a multiple of its Semanas leves, the week before reading as next', () => {
    expect(lightWeeks([twelveWeeks(6)], 12)).toBe('....nL....nL')
    expect(lightWeeks([twelveWeeks(5)], 12)).toBe('...nL...nL..')
    expect(lightWeeks([twelveWeeks(13)], 12)).toBe('............')
    expect(lightWeeks([twelveWeeks(1)], 3)).toBe('LLL')
    expect(lightWeeks([twelveWeeks(null)], 12)).toBe('............')
  })

  it('is paused with the block by a week with no done set', () => {
    expect(lightWeeks([twelveWeeks(6)], 8, [3])).toBe('.....nL.')
  })

  it('restarts its count in each block, and the week before the next block’s first light week reads as next', () => {
    const a = { ...block('A', 3, BLOCK_A.days), lightEvery: 2 }
    const b = { ...BLOCK_B, weeks: 2, lightEvery: 1 }
    expect(lightWeeks([a, b], 8)).toBe('nLnLLnLn')
  })

  it('before the Cycle Start, or with none, is light only when every week of the block is', () => {
    const everyWeek = { ...BLOCK_B, lightEvery: 1 }
    expect(blockState(cycle('2026-10-12', [BLOCK_A, everyWeek], 'B'), [], date(MONDAY)).light).toBe(true)
    expect(blockState(cycle(null, [everyWeek, BLOCK_A], 'A'), [], date(MONDAY)).light).toBe(true)
    expect(blockState(cycle(null, [{ ...BLOCK_A, lightEvery: 2 }], 'A'), [], date(MONDAY))).toMatchObject({ light: false, nextLight: false })
  })
})

describe('the sets a Light Week starts with', () => {
  it('are two thirds of the planned sets, rounded, never below 1, and all of them in any other week', () => {
    expect([1, 2, 3, 4, 5, 6].map((sets) => startingSets(sets, true))).toEqual([1, 1, 2, 3, 3, 4])
    expect([1, 3, 6].map((sets) => startingSets(sets, false))).toEqual([1, 3, 6])
  })

  it('lists the block’s light weeks', () => {
    expect(lightWeeksOf(twelveWeeks(6))).toEqual([6, 12])
    expect(lightWeeksOf(twelveWeeks(13))).toEqual([])
  })
})
