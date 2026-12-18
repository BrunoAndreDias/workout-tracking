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

  it('lays this week out Monday to Sunday, marking the dates the calendar marks', () => {
    const cardio = { ...session('c', '2026-10-06', []), cardio: { done: true, minutes: 20, at: 0 } } as const
    const sessions = [trained('2026-10-04'), trained('2026-10-05', 'upper'), cardio, inSession('2026-10-07', 'lower', pending(5, 100)), trained('2026-10-11')]
    const { week, sessionsThisWeek } = homeFigures(state(sessions), WEDNESDAY)
    expect(week.map((d) => d.date)).toEqual(['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09', '2026-10-10', '2026-10-11'])
    expect(week.map((d) => d.sessions.map((s) => s.id))).toEqual([['s-2026-10-05'], ['c'], [], [], [], [], ['s-2026-10-11']])
    expect(sessionsThisWeek).toBe(3)
  })

  it('counts each marked session of a date with two', () => {
    const second = { ...trained('2026-10-06'), id: ids.session('second') }
    expect(homeFigures(state([trained('2026-10-06'), second]), WEDNESDAY).sessionsThisWeek).toBe(2)
  })

  it('reads the active plan with its block and week', () => {
    const started = { ...PLAN, start: { blockId: ids.block('A'), since: date('2026-09-28') } }
    const plan = (sessions: WorkoutSession[]) => homeFigures({ ...state(sessions), plans: [started] }, WEDNESDAY).activePlan
    expect(plan([])).toMatchObject({ plan: { name: 'Força' }, block: { name: 'Bloco A', weeks: 8 }, week: 1 })
    expect(plan([trained('2026-09-29')])).toMatchObject({ week: 2 })
    expect(homeFigures(state([]), WEDNESDAY).activePlan).toMatchObject({ plan: { name: 'Força' }, week: null })
  })
})
