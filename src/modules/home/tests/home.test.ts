import { describe, expect, it } from 'vitest'
import { block, cycle, date, done, ids, pending, planned, session, SQUAT, trained } from '../../../domain/workoutFixtures.ts'
import type { BlockOf, LoggedSet, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { homeFigures } from '../index.ts'

const DAYS: BlockOf<'ulf'>['days'] = [
  { id: ids.day('upper'), name: 'Upper', exercises: [planned(SQUAT, 'main')] },
  { id: ids.day('lower'), name: 'Lower', exercises: [] },
  { id: ids.day('full'), name: 'Full body', exercises: [] },
]
const PLAN = cycle(null, [block('A', 8, DAYS)], 'A')
const WEDNESDAY = date('2026-10-07')

const state = (sessions: WorkoutSession[], active = true): WorkoutState => ({ exercises: [], plans: [PLAN], activePlanId: active ? PLAN.id : null, sessions })

const doneSet = done(5, 100)
const inSession = (on: string, dayId: string | null, ...sets: LoggedSet[]) => session(`s-${on}`, on, [{ exerciseId: SQUAT, sets, target: { kg: 100, reps: 5, rir: 2 } }], dayId)

describe('Início', () => {
  it('offers the start picker when today has no session', () => {
    expect(homeFigures(state([trained('2026-10-05', 'upper')]), WEDNESDAY).today).toEqual({ kind: 'start' })
  })

  it('shows today’s session in progress, with its done and total sets and the next Exercise’s target', () => {
    const today = homeFigures(state([inSession('2026-10-07', 'upper', doneSet, pending(5, 100))]), WEDNESDAY).today
    expect(today).toMatchObject({ kind: 'inProgress', done: 1, total: 2, next: { exerciseId: SQUAT, target: { kg: 100, reps: 5, rir: 2 } } })
  })

  it('counts a session today with no done set as unfinished, and one with all sets done as finished', () => {
    expect(homeFigures(state([inSession('2026-10-07', 'upper')]), WEDNESDAY).today).toMatchObject({ kind: 'inProgress', done: 0, total: 0, next: null })
    expect(homeFigures(state([inSession('2026-10-07', 'upper', doneSet, doneSet)]), WEDNESDAY).today).toEqual({ kind: 'start' })
  })

  it('offers the picker again once every session today is finished, and shows an unfinished one beside a finished one', () => {
    const finished = trained('2026-10-07', 'upper')
    const open = { ...inSession('2026-10-07', 'lower', pending(5, 100)), id: ids.session('open') }
    expect(homeFigures(state([finished, open]), WEDNESDAY).today).toMatchObject({ kind: 'inProgress', session: { id: 'open' } })
  })

  it('treats a cardio-only session done today as finished', () => {
    const cardio = { ...session('c', '2026-10-07', []), cardio: { done: true, minutes: 20, at: 0 } } as const
    expect(homeFigures(state([cardio]), WEDNESDAY).today).toEqual({ kind: 'start' })
  })

  it('has no active plan without one', () => {
    expect(homeFigures(state([], false), WEDNESDAY).activePlan).toBe(null)
  })

  it('counts this week’s sessions from Monday to today', () => {
    const sessions = [trained('2026-10-04'), trained('2026-10-05'), trained('2026-10-07'), trained('2026-10-08')]
    expect(homeFigures(state(sessions), WEDNESDAY).sessionsThisWeek).toBe(2)
  })

  it('reads the active plan', () => {
    expect(homeFigures(state([]), WEDNESDAY).activePlan?.name).toBe('Força')
  })
})
