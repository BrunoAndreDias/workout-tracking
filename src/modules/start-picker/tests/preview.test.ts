import { describe, expect, it } from 'vitest'
import { DEFAULT_PROGRESSION, NIVEIS } from '../../../domain/progression.ts'
import { block, cycle, date, done, HISTORY, ids, PEITO, planned, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import { emptyWorkouts } from '../../../domain/workouts.ts'
import type { BlockOf, WorkoutDay, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { newSession } from '../../workout-session/newSession.ts'
import { startPreview } from '../index.ts'

const ON = date('2026-10-06')

function stateOf(day: WorkoutDay, sessions: readonly WorkoutSession[] = HISTORY, lightEvery: number | null = null, startOn: string | null = null): WorkoutState {
  const days: BlockOf<'ulf'>['days'] = [day, { id: ids.day('d2'), name: 'Dia 2', exercises: [] }, { id: ids.day('d3'), name: 'Dia 3', exercises: [] }]
  const plan = cycle(startOn, [{ ...block('b', 8, days), lightEvery }], 'b')
  return { ...emptyWorkouts(), plans: [plan], activePlanId: plan.id, sessions: [...sessions] }
}

function started(state: WorkoutState, day: WorkoutDay, on = ON) {
  const result = newSession(state, day.id, on, ids.session('new'), DEFAULT_PROGRESSION)
  if (result.kind === 'refused') throw new Error(result.rule)
  return result.session
}

function previewed(state: WorkoutState, day: WorkoutDay, on = ON) {
  const preview = startPreview(state, day.id, on, DEFAULT_PROGRESSION)
  if (!preview) throw new Error('no preview')
  return preview
}

const heavierThanLast = (exerciseId: ReturnType<typeof ids.exercise>, on: string) =>
  session(`h-${exerciseId}`, on, [{ exerciseId, sets: [done(8, 60, 4), done(8, 60, 4)], target: { kg: 60, reps: 7, rir: 2 } }])
const sameAsLast = (exerciseId: ReturnType<typeof ids.exercise>, on: string) =>
  session(`p-${exerciseId}`, on, [{ exerciseId, sets: [done(8, 60, 2), done(8, 60, 2), done(8, 60, 2)], target: { kg: 60, reps: 8, rir: 2 }, pain: 6 }])

describe('the start preview', () => {
  it('counts the Exercises and the sets the started session gets, and shows the changed targets it starts at', () => {
    const state = stateOf(PEITO)
    const session = started(state, PEITO)
    const preview = previewed(state, PEITO)
    expect(preview.exercises).toBe(session.exercises.length)
    expect(preview.sets).toBe(session.exercises.reduce((n, e) => n + e.sets.length, 0))
    expect(preview.changed.map(({ exerciseId, target }) => ({ exerciseId, target }))).toEqual([{ exerciseId: SUPINO, target: session.exercises[0].target }])
  })

  it('counts the light sets and shows the light targets in a Light Week', () => {
    const state = stateOf(PEITO, HISTORY, 2, '2026-09-28')
    const session = started(state, PEITO)
    const preview = previewed(state, PEITO)
    expect(preview.sets).toBe(session.exercises.reduce((n, e) => n + e.sets.length, 0))
    expect(preview.sets).toBe(4)
    expect(preview.changed[0]).toMatchObject({ target: { rir: 4, light: true }, change: { kind: 'reps', by: -1 } })
  })

  it('names the change since the last done set: reps up, kg first, down', () => {
    expect(previewed(stateOf(PEITO), PEITO).changed[0].change).toEqual({ kind: 'reps', by: 1 })
    expect(previewed(stateOf(PEITO, [heavierThanLast(SUPINO, '2026-10-01')]), PEITO).changed[0].change).toEqual({ kind: 'kg', by: 2.5 })
  })

  it('leaves out an Exercise whose target is the same as last time, and says the rest are the same', () => {
    const two: WorkoutDay = { id: ids.day('two'), name: 'Dois', exercises: [planned(SUPINO, 'main'), planned(SQUAT, 'main')] }
    const preview = previewed(stateOf(two, [heavierThanLast(SUPINO, '2026-10-01'), sameAsLast(SQUAT, '2026-10-02')]), two)
    expect(preview.changed.map((c) => c.exerciseId)).toEqual([SUPINO])
    expect(preview.rest).toEqual({ exercises: 1, sameAsLast: true })
  })

  it('leaves out an Exercise never done, and does not call it the same as last time', () => {
    const preview = previewed(stateOf(PEITO), PEITO)
    expect(preview.changed.map((c) => c.exerciseId)).not.toContain(REMO)
    expect(preview.rest).toEqual({ exercises: 1, sameAsLast: false })
  })

  it('shows at most 3 changed Exercises, and counts the rest without calling them the same', () => {
    const lifts = ['a', 'b', 'c', 'd'].map((id) => ids.exercise(`ex-${id}`))
    const many: WorkoutDay = { id: ids.day('many'), name: 'Muitos', exercises: [...lifts.map((id) => planned(id, 'main', 2)), planned(SUPINO, 'main', 1)], cardio: { minutes: 20, at: 0 } }
    const preview = previewed(stateOf(many, [...lifts.map((id) => heavierThanLast(id, '2026-10-01')), sameAsLast(SUPINO, '2026-10-02')]), many)
    expect(preview.changed.map((c) => c.exerciseId)).toEqual(lifts.slice(0, 3))
    expect(preview).toMatchObject({ exercises: 5, sets: 9, cardioMinutes: 20, rest: { exercises: 2, sameAsLast: false } })
  })

  it('has no rest when every Exercise changed', () => {
    expect(previewed(stateOf(PEITO, [heavierThanLast(SUPINO, '2026-10-01'), heavierThanLast(REMO, '2026-10-01')]), PEITO).rest).toBeNull()
  })

  it('has no preview for a day outside the current block or without an active plan', () => {
    expect(startPreview(stateOf(PEITO), ids.day('elsewhere'), ON, DEFAULT_PROGRESSION)).toBeNull()
    expect(startPreview({ ...stateOf(PEITO), activePlanId: null }, PEITO.id, ON, DEFAULT_PROGRESSION)).toBeNull()
  })
})

describe('the preview and the started session under non-default Settings', () => {
  const custom = { bands: [...DEFAULT_PROGRESSION.bands, { from: 100, step: 5 }], rir: NIVEIS[2]?.rir ?? DEFAULT_PROGRESSION.rir }
  const heavy = session('heavy', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(8, 100, 2), done(8, 100, 2), done(8, 100, 2)], target: { kg: 100, reps: 8, rir: 2 } }])

  it('show the same targets, from the same bands and Nível', () => {
    const state = stateOf(PEITO, [heavy])
    const result = newSession(state, PEITO.id, ON, ids.session('new'), custom)
    if (result.kind === 'refused') throw new Error(result.rule)
    const preview = startPreview(state, PEITO.id, ON, custom)
    expect(result.session.exercises[0]?.target).toMatchObject({ kg: 105, rir: 1, rirMax: 2 })
    expect(preview?.changed.map(({ exerciseId, target }) => ({ exerciseId, target }))).toEqual([{ exerciseId: SUPINO, target: result.session.exercises[0]?.target }])
  })

  it('leave a saved session with the target it was started at', () => {
    const state = stateOf(PEITO, [heavy])
    const result = newSession(state, PEITO.id, ON, ids.session('new'), custom)
    if (result.kind === 'refused') throw new Error(result.rule)
    expect(state.sessions).toEqual([heavy])
    const later = newSession({ ...state, sessions: [heavy] }, PEITO.id, ON, ids.session('again'), DEFAULT_PROGRESSION)
    expect(later.kind === 'started' && later.session.exercises[0]?.target).toMatchObject({ kg: 102.5, rir: 2 })
  })
})
