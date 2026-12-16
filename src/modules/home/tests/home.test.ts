import { describe, expect, it } from 'vitest'
import { block, cycle, date, ids, planned, SQUAT, trained } from '../../../domain/workoutFixtures.ts'
import type { BlockOf, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { homeFigures } from '../index.ts'

const DAYS: BlockOf<'ulf'>['days'] = [
  { id: ids.day('upper'), name: 'Upper', exercises: [planned(SQUAT, 'main')] },
  { id: ids.day('lower'), name: 'Lower', exercises: [] },
  { id: ids.day('full'), name: 'Full body', exercises: [] },
]
const PLAN = cycle(null, [block('A', 8, DAYS)], 'A')
const WEDNESDAY = date('2026-10-07')

const state = (sessions: WorkoutSession[], active = true): WorkoutState => ({ exercises: [], plans: [PLAN], activePlanId: active ? PLAN.id : null, sessions })

describe('Início', () => {
  it('says today is logged once a session is on today', () => {
    expect(homeFigures(state([trained('2026-10-07', 'upper')]), WEDNESDAY).today).toEqual({ kind: 'logged' })
  })

  it('names the active plan’s next Workout Day when today has no session', () => {
    const today = homeFigures(state([trained('2026-10-05', 'upper')]), WEDNESDAY).today
    expect(today.kind === 'next' && today.day.name).toBe('Lower')
  })

  it('has no next day and no plan without an active plan', () => {
    const figures = homeFigures(state([], false), WEDNESDAY)
    expect(figures.today).toEqual({ kind: 'none' })
    expect(figures.activePlan).toBe(null)
  })

  it('counts this week’s sessions from Monday to today', () => {
    const sessions = [trained('2026-10-04'), trained('2026-10-05'), trained('2026-10-07'), trained('2026-10-08')]
    expect(homeFigures(state(sessions), WEDNESDAY).sessionsThisWeek).toBe(2)
  })

  it('takes the latest session up to today as the last one, and none without any', () => {
    const sessions = [trained('2026-10-06', 'lower'), trained('2026-10-02', 'upper'), trained('2026-10-09', 'full')]
    expect(homeFigures(state(sessions), WEDNESDAY).lastSession?.date).toBe('2026-10-06')
    expect(homeFigures(state([trained('2026-10-09')]), WEDNESDAY).lastSession).toBe(null)
  })

  it('reads the active plan', () => {
    expect(homeFigures(state([]), WEDNESDAY).activePlan?.name).toBe('Força')
  })
})
