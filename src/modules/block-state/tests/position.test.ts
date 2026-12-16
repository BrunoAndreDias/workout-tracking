import { describe, expect, it } from 'vitest'
import { cycle, pending, session, SQUAT, trained } from '../../../domain/workoutFixtures.ts'
import { BLOCK_A, BLOCKS_AB, MONDAY, where } from './blockFixtures.ts'

describe('the current Training Block and its week', () => {
  it('is not started while the plan has no Cycle Start', () => {
    expect(where(cycle(null, BLOCKS_AB, 'A'), [], '2026-10-07')).toEqual({ kind: 'notStarted' })
  })

  it('before the week of the Cycle Start, starts later on the start block', () => {
    expect(where(cycle('2026-10-07', BLOCKS_AB, 'A'), [], '2026-10-04')).toEqual({ kind: 'startsLater', startBlock: 'Bloco A' })
    expect(where(cycle('2026-10-07', BLOCKS_AB, 'B'), [], '2026-10-04')).toEqual({ kind: 'startsLater', startBlock: 'Bloco B' })
  })

  it('counts the week the cycle started from its Monday, and nothing before it', () => {
    expect(where(cycle('2026-10-07', BLOCKS_AB, 'A'), [], MONDAY)).toEqual({ block: 'Bloco A', week: 1, movedFrom: null })
  })

  it('a week without a done set pauses the block, and two sessions in one week count once', () => {
    const sessions = [trained('2026-10-06'), trained('2026-10-08'), session('empty', '2026-10-13', [{ exerciseId: SQUAT, sets: [pending(5, 80)] }])]
    expect(where(cycle(MONDAY, BLOCKS_AB, 'A'), sessions, '2026-10-21')).toEqual({ block: 'Bloco A', week: 2, movedFrom: null })
  })

  it('a week with only a done Cardio pauses the block', () => {
    const cardioOnly = { ...session('cardio', '2026-10-14', [], 'a1'), cardio: { done: true, minutes: 60, at: 0 } } as const
    const sessions = [trained('2026-10-06'), cardioOnly]
    expect(where(cycle(MONDAY, BLOCKS_AB, 'A'), sessions, '2026-10-21')).toEqual({ block: 'Bloco A', week: 2, movedFrom: null })
  })

  it('ignores sessions before the start and the sessions of the week asked about', () => {
    const sessions = [trained('2026-09-29'), trained('2026-10-12')]
    expect(where(cycle(MONDAY, BLOCKS_AB, 'A'), sessions, '2026-10-12')).toMatchObject({ week: 1 })
  })

  it('moves into the next block after the block’s training weeks, naming the one before on its week 1', () => {
    const sessions = [trained(MONDAY), trained('2026-10-12')]
    expect(where(cycle(MONDAY, BLOCKS_AB, 'A'), sessions, '2026-10-19')).toEqual({ block: 'Bloco B', week: 1, movedFrom: 'Bloco A' })
  })

  it('wraps to the first block after the last', () => {
    const sessions = [MONDAY, '2026-10-12', '2026-10-19', '2026-10-26'].map((d) => trained(d))
    expect(where(cycle(MONDAY, BLOCKS_AB, 'A'), sessions, '2026-11-02')).toEqual({ block: 'Bloco A', week: 2, movedFrom: null })
    expect(where(cycle(MONDAY, BLOCKS_AB, 'A'), sessions.slice(0, 3), '2026-10-26')).toEqual({ block: 'Bloco A', week: 1, movedFrom: 'Bloco B' })
  })

  it('starts from the block named in the start, and is not started when that block is gone', () => {
    expect(where(cycle(MONDAY, BLOCKS_AB, 'B'), [trained(MONDAY)], '2026-10-12')).toEqual({ block: 'Bloco A', week: 1, movedFrom: 'Bloco B' })
    expect(where(cycle(MONDAY, BLOCKS_AB, 'gone'), [], '2026-10-12')).toEqual({ kind: 'notStarted' })
  })

  it('a plan with one block has no block before it', () => {
    expect(where(cycle(MONDAY, [BLOCK_A], 'A'), [MONDAY, '2026-10-12'].map((d) => trained(d)), '2026-10-19')).toEqual({ block: 'Bloco A', week: 1, movedFrom: null })
  })
})
