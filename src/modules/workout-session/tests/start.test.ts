import { describe, expect, it } from 'vitest'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import { block, cycle, date, HISTORY, ids, PEITO, pending, REMO, SUPINO } from '../../../domain/workoutFixtures.ts'
import { emptyWorkouts } from '../../../domain/workouts.ts'
import type { WorkoutDay, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { newSession } from '../newSession.ts'
import { sessionsRead, storedSessions } from '../testing.ts'

const ON = date('2026-10-06')
const REASON = '\nÚltima 62,5 kg × 7/7'
const SUPINO_PLAN = { role: 'main', sets: 4, reps: { min: 6, max: 8 } } as const
const REMO_PLAN = { role: 'isolation', sets: 2, reps: { min: 10, max: 15 } } as const

function planned(day: WorkoutDay, sessions: readonly WorkoutSession[] = HISTORY, lightEvery: number | null = null, startOn: string | null = null): WorkoutState {
  const plan = cycle(startOn, [{ ...block('b', 8, [day, { id: ids.day('d2'), name: 'Dia 2', exercises: [] }, { id: ids.day('d3'), name: 'Dia 3', exercises: [] }]), lightEvery }], 'b')
  return { ...emptyWorkouts(), plans: [plan], activePlanId: plan.id, sessions: [...sessions] }
}

function startFrom(...args: Parameters<typeof newSession>): WorkoutSession {
  const started = newSession(...args)
  if (started.kind === 'refused') throw new Error(started.rule)
  return started.session
}

describe('a new session', () => {
  it('from a Workout Day fills each planned set, pending, at its Suggested Target, and keeps the target with its reason', () => {
    const started = startFrom(planned(PEITO), PEITO.id, ON, ids.session('new'), DEFAULT_PROGRESSION)
    expect(started).toMatchObject({ id: 'new', date: '2026-10-06', workoutDayId: 'd-peito' })
    const [supino, remo] = started.exercises
    expect(supino).toEqual({ exerciseId: SUPINO, sets: Array(4).fill(pending(8, 62.5)), target: { kg: 62.5, reps: 8, rir: 2 }, reason: REASON, planned: SUPINO_PLAN })
    expect(remo).toEqual({ exerciseId: REMO, sets: [pending(null, null), pending(null, null)], planned: REMO_PLAN })
  })

  it('in a Light Week starts each Planned Exercise with two thirds of its sets, rounded, at a target marked light, and keeps the planned count', () => {
    const [supino, remo] = startFrom(planned(PEITO, HISTORY, 2, '2026-09-28'), PEITO.id, ON, ids.session('new'), DEFAULT_PROGRESSION).exercises
    expect(supino).toMatchObject({ sets: Array(3).fill(pending(6, 62.5)), target: { kg: 62.5, reps: 6, rir: 4, light: true }, planned: SUPINO_PLAN })
    expect(remo).toEqual({ exerciseId: REMO, sets: [pending(null, null)], planned: REMO_PLAN })
  })

  it('in an early light week starts only the ticked Exercises light, and the rest as planned', () => {
    const state = planned(PEITO, HISTORY, null, '2026-09-28')
    const early = { ...state, plans: state.plans.map((p) => ({ ...p, earlyLight: [{ from: date('2026-10-05'), exerciseIds: [SUPINO] }] })) }
    const [supino, remo] = startFrom(early, PEITO.id, ON, ids.session('new'), DEFAULT_PROGRESSION).exercises
    expect(supino).toMatchObject({ sets: Array(3).fill(pending(6, 62.5)), target: { rir: 4, light: true } })
    expect(remo).toEqual({ exerciseId: REMO, sets: [pending(null, null), pending(null, null)], planned: REMO_PLAN })
  })

  it('in a whole early light week starts every Exercise light', () => {
    const state = planned(PEITO, HISTORY, null, '2026-09-28')
    const early = { ...state, plans: state.plans.map((p) => ({ ...p, earlyLight: [{ from: date('2026-10-05'), exerciseIds: null }] })) }
    const [supino, remo] = startFrom(early, PEITO.id, ON, ids.session('new'), DEFAULT_PROGRESSION).exercises
    expect(supino?.sets).toHaveLength(3)
    expect(remo?.sets).toHaveLength(1)
  })

  it('in the week before a Light Week starts every planned set at the normal target', () => {
    const [supino] = startFrom(planned(PEITO, HISTORY, 2, '2026-09-28'), PEITO.id, date('2026-10-02'), ids.session('new'), DEFAULT_PROGRESSION).exercises
    expect(supino?.sets).toHaveLength(4)
    expect(supino?.target).not.toHaveProperty('light')
  })

  it('from a day whose Exercises were never done leaves their sets empty, with no target', () => {
    expect(startFrom(planned(PEITO, []), PEITO.id, ON, ids.session('new'), DEFAULT_PROGRESSION).exercises).toEqual([
      { exerciseId: SUPINO, sets: Array(4).fill(pending(null, null)), planned: SUPINO_PLAN },
      { exerciseId: REMO, sets: [pending(null, null), pending(null, null)], planned: REMO_PLAN },
    ])
  })

  it('from a day with a Cardio gets it pending at the planned minutes, in the same place', () => {
    const day = { ...PEITO, cardio: { minutes: 25, at: 1 } }
    expect(startFrom(planned(day), day.id, ON, ids.session('c'), DEFAULT_PROGRESSION).cardio).toEqual({ done: false, minutes: 25, at: 1 })
    expect(startFrom(planned(PEITO), PEITO.id, ON, ids.session('c'), DEFAULT_PROGRESSION)).not.toHaveProperty('cardio')
  })

  it('from a day with a superset gets the same superset, as the session stores one, and the day keeps its own', () => {
    const day = { ...PEITO, supersets: [[SUPINO, REMO]] }
    const started = startFrom(planned(day), day.id, ON, ids.session('s'), DEFAULT_PROGRESSION)
    expect(started.supersets).toEqual([[{ exerciseId: SUPINO, offset: 0 }, { exerciseId: REMO, offset: 0 }]])
    expect(sessionsRead(JSON.parse(JSON.stringify(storedSessions([started]))))).toEqual([started])
    expect(startFrom(planned(PEITO), PEITO.id, ON, ids.session('s'), DEFAULT_PROGRESSION)).not.toHaveProperty('supersets')
  })

  it('from a Workout Day keeps the day name and each Planned Exercise as planned, which the stored check reads back', () => {
    const started = startFrom(planned(PEITO), PEITO.id, ON, ids.session('new'), DEFAULT_PROGRESSION)
    expect(started.dayName).toBe('Peito')
    expect(started.exercises.map((e) => e.planned)).toEqual([SUPINO_PLAN, REMO_PLAN])
    expect(sessionsRead(JSON.parse(JSON.stringify(storedSessions([started]))))).toEqual([started])
  })

  it('started blank is empty', () => {
    expect(startFrom(planned(PEITO), null, ON, ids.session('b'), DEFAULT_PROGRESSION)).toEqual({ id: 'b', date: '2026-10-06', workoutDayId: null, exercises: [] })
  })

  it('on a date before the Cycle Start plans from the start block, light or not, and refuses the first block’s days', () => {
    const empty = (id: string) => ({ id: ids.day(id), name: id, exercises: [] })
    const first = block('a', 8, [empty('a1'), empty('a2'), empty('a3')])
    const start = { ...block('b', 1, [PEITO, empty('b2'), empty('b3')]), lightEvery: 1 }
    const plan = cycle('2026-10-12', [first, start], 'b')
    const state: WorkoutState = { ...emptyWorkouts(), plans: [plan], activePlanId: plan.id, sessions: [...HISTORY] }
    const [supino] = startFrom(state, PEITO.id, ON, ids.session('new'), DEFAULT_PROGRESSION).exercises
    expect(supino?.target?.light).toBe(true)
    expect(newSession(state, ids.day('a1'), ON, ids.session('new'), DEFAULT_PROGRESSION).kind).toBe('refused')
  })
})
