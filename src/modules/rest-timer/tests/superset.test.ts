import { describe, expect, it } from 'vitest'
import { done, pending, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { LoggedSet, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { restAfter } from '../restTimer.ts'
import { BENCH, contextFor, CRUNCH, DAY, KEEP, NOW, onDay, RAISE, S1, seconds, started, tick } from './restFixtures.ts'

const lift = (exerciseId: ExerciseId, doneSets: number, total = 3): SessionExercise => ({
  exerciseId,
  sets: Array.from({ length: total }, (_, i): LoggedSet => (i < doneSets ? done(8, 60) : pending(8, 60))),
})

const together = (exercises: readonly SessionExercise[], dayId: string | null = null, ticked: readonly ExerciseId[] = []): WorkoutSession => ({
  ...onDay(exercises, dayId),
  supersets: [exercises.map((e) => ({ exerciseId: e.exerciseId, offset: ticked.includes(e.exerciseId) ? e.sets.filter((set) => set.done).length - 1 : e.sets.filter((set) => set.done).length }))],
})

describe('a tick inside a superset round', () => {
  it('starts no rest, and keeps a rest that is running', () => {
    const s = together([lift(RAISE, 0), lift(SUPINO, 0)])
    expect(restAfter(tick(RAISE, 0), contextFor(s))).toEqual(KEEP)
    const running = { sessionId: S1, exerciseId: SUPINO, setIndex: 2, startedAt: NOW - 1_000, endsAt: NOW + 89_000, total: 90_000 }
    expect(restAfter(tick(RAISE, 0), contextFor(s, { running }))).toEqual(KEEP)
  })

  it('starts one rest at the round’s last tick, as long as the longest Role ticked in it', () => {
    const s = together([lift(RAISE, 1), lift(SUPINO, 0)], null, [RAISE])
    expect(restAfter(tick(SUPINO, 0), contextFor(s))).toEqual(started({ sessionId: S1, exerciseId: SUPINO, setIndex: 0, startedAt: NOW, endsAt: NOW + 90_000, total: 90_000 }))
  })

  it('rests 3:00 after a round of a Principal and an Isolamento', () => {
    const s = together([lift(SUPINO, 1), lift(CRUNCH, 0)], DAY.id, [SUPINO])
    const roles = { ...s, exercises: s.exercises.map((e) => (e.exerciseId === CRUNCH ? { ...e, planned: { role: 'isolation' as const, sets: 3, reps: { min: 8, max: 12 } } } : e)) }
    expect(seconds(restAfter(tick(CRUNCH, 0), contextFor(roles)))).toBe(180)
  })

  it('takes only the Exercises ticked in the round, not one that dropped out of it', () => {
    const s = together([lift(SUPINO, 3), lift(CRUNCH, 0)], DAY.id)
    expect(seconds(restAfter(tick(CRUNCH, 0), contextFor(s)))).toBe(60)
  })

  it('rests after each tick once the others have no pending set, by that Exercise’s own Role', () => {
    const s = together([lift(BENCH, 1, 3), lift(CRUNCH, 2, 2)])
    expect(seconds(restAfter(tick(BENCH, 1), contextFor(s)))).toBe(120)
  })

  it('starts no rest after the last pending set of the session', () => {
    const s = together([lift(BENCH, 3), lift(CRUNCH, 1, 2)])
    expect(restAfter(tick(CRUNCH, 1), contextFor(s))).toEqual(KEEP)
  })

  it('cancels the rest the round’s last tick started when that set is un-ticked', () => {
    const s = together([lift(RAISE, 1), lift(SUPINO, 1)], null, [RAISE, SUPINO])
    const running = { sessionId: S1, exerciseId: SUPINO, setIndex: 0, startedAt: NOW, endsAt: NOW + 90_000, total: 90_000 }
    expect(restAfter(tick(SUPINO, 0, false), contextFor(s, { running }))).toEqual({ kind: 'cancel' })
  })

  it('ends the round at the tick of an Exercise that joined it half way, with the Roles of those ticked in it', () => {
    const s: WorkoutSession = {
      ...onDay([lift(RAISE, 2), lift(SUPINO, 2), lift(BENCH, 0)], null),
      supersets: [[{ exerciseId: RAISE, offset: 0 }, { exerciseId: SUPINO, offset: 0 }, { exerciseId: BENCH, offset: -1 }]],
    }
    expect(seconds(restAfter(tick(BENCH, 0), contextFor(s)))).toBe(120)
  })
})
