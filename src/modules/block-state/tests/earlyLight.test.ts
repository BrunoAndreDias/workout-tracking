import { describe, expect, it } from 'vitest'
import { addDays } from '../../../domain/dates.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { block, cycle, date, SQUAT, SUPINO, trained } from '../../../domain/workoutFixtures.ts'
import type { EarlyLightWeek, PlanOf, WorkoutPlan } from '../../../domain/workouts.ts'
import { blockState, earlyLightOffer, lightFor } from '../index.ts'
import { BLOCK_A, BLOCK_B, MONDAY } from './blockFixtures.ts'

const twelve = { ...block('A', 12, BLOCK_A.days), lightEvery: 6 }

const mondayOfWeek = (week: number): IsoDate => addDays(date(MONDAY), 7 * (week - 1))

const planOf = (blocks: PlanOf<'ulf'>['blocks'], ...early: EarlyLightWeek[]): WorkoutPlan => ({ ...cycle(MONDAY, blocks, blocks[0].id), ...(early.length > 0 && { earlyLight: early }) })

const planWith = (...early: EarlyLightWeek[]) => planOf([twelve], ...early)

const whole = (week: number): EarlyLightWeek => ({ from: mondayOfWeek(week), exerciseIds: null })

const some = (week: number, ...exerciseIds: ExerciseId[]): EarlyLightWeek => ({ from: mondayOfWeek(week), exerciseIds })

const trainedBefore = (week: number) => Array.from({ length: week - 1 }, (_, i) => trained(mondayOfWeek(i + 1)))

function pattern(plan: WorkoutPlan, weeks: number): string {
  return Array.from({ length: weeks }, (_, i) => {
    const now = blockState(plan, trainedBefore(i + 1), mondayOfWeek(i + 1))
    if (now.light) return 'L'
    if (now.lightExercises.length > 0) return 'p'
    return now.nextLight ? 'n' : '.'
  }).join('')
}

describe('an early light week', () => {
  it('with none stored leaves the light weeks to the rhythm', () => {
    expect(pattern(planWith(), 12)).toBe('....nL....nL')
  })

  it('on every Exercise restarts the rhythm from that week: week 4 light makes week 10 light and week 12 not', () => {
    expect(pattern(planWith(whole(4)), 12)).toBe('..nL....nL..')
  })

  it('on some Exercises leaves the rhythm alone and lightens only those', () => {
    expect(pattern(planWith(some(4, SQUAT)), 12)).toBe('..npnL....nL')
    const now = blockState(planWith(some(4, SQUAT)), trainedBefore(4), mondayOfWeek(4))
    expect([lightFor(now, SQUAT), lightFor(now, SUPINO)]).toEqual([true, false])
  })

  it('that a restart would put past the block’s end leaves the block with no more light weeks', () => {
    expect(pattern(planWith(whole(11)), 12)).toBe('....nL...nL.')
  })

  it('does not restart the next block’s count', () => {
    const a = { ...block('A', 4, BLOCK_A.days), lightEvery: 3 }
    const b = { ...block('B', 6, BLOCK_B.days), lightEvery: 3 }
    expect(pattern(planOf([a, b], whole(2)), 10)).toBe('nL...nL.nL')
  })

  it('waits through weeks without training for the next training week', () => {
    const plan = planWith(whole(5))
    const sessions = trainedBefore(5)
    expect(blockState(plan, sessions, mondayOfWeek(5)).light).toBe(true)
    expect(blockState(plan, sessions, mondayOfWeek(7))).toMatchObject({ light: true, position: { kind: 'inBlock', week: 5 } })
  })

  it('lists the block’s light weeks with the early one and the restart', () => {
    expect(blockState(planWith(whole(4)), trainedBefore(5), mondayOfWeek(5)).lightWeeks).toEqual([4, 10])
    expect(blockState(planWith(), trainedBefore(5), mondayOfWeek(5)).lightWeeks).toEqual([6, 12])
  })

  it('lists a partial week apart from the whole ones, with no rhythm too', () => {
    const now = blockState(planOf([{ ...twelve, lightEvery: null }], some(4, SQUAT), whole(8)), trainedBefore(9), mondayOfWeek(9))
    expect(now.lightWeeks).toEqual([4, 8])
    expect(now.partialLightWeeks).toEqual([4])
  })

  it('is read by the week it landed on, not by a week with no sessions that came before it', () => {
    const plan = planWith(whole(4))
    expect(blockState(plan, trainedBefore(5), mondayOfWeek(3)).light).toBe(false)
    expect(blockState(plan, trainedBefore(6), mondayOfWeek(4)).light).toBe(true)
  })
})

describe('offering an early light week', () => {
  it('lands on this week while it holds no done set, and on the next training week after one', () => {
    expect(earlyLightOffer(planWith(), trainedBefore(4), mondayOfWeek(4))).toMatchObject({ lands: 'thisWeek', from: mondayOfWeek(4), available: true, cancel: null })
    const trainedNow = [...trainedBefore(4), trained(addDays(mondayOfWeek(4), 1))]
    expect(earlyLightOffer(planWith(), trainedNow, addDays(mondayOfWeek(4), 2))).toMatchObject({ lands: 'nextWeek', from: mondayOfWeek(5), available: true })
  })

  it('is hidden when this week is already a planned light week, whether the rhythm’s or an early one', () => {
    expect(earlyLightOffer(planWith(), trainedBefore(6), mondayOfWeek(6))?.available).toBe(false)
    expect(earlyLightOffer(planWith(whole(3)), trainedBefore(3), mondayOfWeek(3))).toMatchObject({ available: false, cancel: mondayOfWeek(3) })
  })

  it('offers to cancel an early light week until its week holds a done set', () => {
    const plan = planWith(some(5, SQUAT))
    expect(earlyLightOffer(plan, trainedBefore(5), mondayOfWeek(4))?.cancel).toBe(mondayOfWeek(5))
    expect(earlyLightOffer(plan, [...trainedBefore(5), trained(mondayOfWeek(5))], mondayOfWeek(5))?.cancel).toBeNull()
  })

  it('is not offered before the Cycle Start', () => {
    expect(earlyLightOffer(cycle(null, [twelve], 'A'), [], date(MONDAY))).toBeNull()
  })
})
