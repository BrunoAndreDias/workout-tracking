import { describe, expect, it } from 'vitest'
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

function startedTargets(state: WorkoutState, day: WorkoutDay, on = ON) {
  const started = newSession(state, day.id, on, ids.session('new'))
  if (started.kind === 'refused') throw new Error(started.rule)
  return started.session.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length, target: e.target ?? null }))
}

function previewed(state: WorkoutState, day: WorkoutDay, on = ON) {
  const preview = startPreview(state, day.id, on)
  if (!preview) throw new Error('no preview')
  return preview
}

describe('the start preview', () => {
  it('shows the targets and set counts the started session gets', () => {
    const state = stateOf(PEITO)
    expect(previewed(state, PEITO).rows.map(({ exerciseId, sets, target }) => ({ exerciseId, sets, target }))).toEqual(startedTargets(state, PEITO))
  })

  it('shows the same targets, marked light, in a Light Week', () => {
    const state = stateOf(PEITO, HISTORY, 2, '2026-09-28')
    const rows = previewed(state, PEITO).rows
    expect(rows.map(({ exerciseId, sets, target }) => ({ exerciseId, sets, target }))).toEqual(startedTargets(state, PEITO))
    expect(rows[0].target).toMatchObject({ rir: 4, light: true })
    expect(rows[0].sets).toBe(3)
  })

  it('names the change since the last done set: reps up, kg first, igual, down', () => {
    const state = stateOf(PEITO)
    expect(previewed(state, PEITO).rows[0].change).toEqual({ kind: 'reps', by: 1 })
    expect(previewed(stateOf(PEITO, HISTORY, 2, '2026-09-28'), PEITO).rows[0].change).toEqual({ kind: 'reps', by: -1 })
    const heavier = [session('h', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(8, 60, 4), done(8, 60, 4)], target: { kg: 60, reps: 7, rir: 2 } }])]
    expect(previewed(stateOf(PEITO, heavier), PEITO).rows[0].change).toEqual({ kind: 'kg', by: 2.5 })
    const hurt = [session('p', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(8, 60, 2), done(8, 60, 2), done(8, 60, 2)], target: { kg: 60, reps: 8, rir: 2 }, pain: 6 }])]
    expect(previewed(stateOf(PEITO, hurt), PEITO).rows[0].change).toEqual({ kind: 'same' })
  })

  it('shows an Exercise never done with its planned sets and no target or change', () => {
    const [, remo] = previewed(stateOf(PEITO), PEITO).rows
    expect(remo).toMatchObject({ exerciseId: REMO, sets: 2, target: null, change: null })
  })

  it('shows the first 3 Exercises, then the rest, the total sets and the planned Cardio', () => {
    const many: WorkoutDay = { id: ids.day('many'), name: 'Muitos', exercises: [planned(SUPINO, 'main', 4), planned(REMO, 'isolation', 2), planned(SQUAT, 'main', 3), planned(SUPINO, 'main', 1), planned(REMO, 'main', 1)], cardio: { minutes: 20, at: 0 } }
    const preview = previewed(stateOf(many), many)
    expect(preview.rows).toHaveLength(3)
    expect(preview.more).toEqual({ exercises: 2, sets: 11, cardioMinutes: 20 })
    expect(previewed(stateOf(PEITO), PEITO).more).toBeNull()
  })

  it('has no preview for a day outside the current block or without an active plan', () => {
    expect(startPreview(stateOf(PEITO), ids.day('elsewhere'), ON)).toBeNull()
    expect(startPreview({ ...stateOf(PEITO), activePlanId: null }, PEITO.id, ON)).toBeNull()
  })
})
