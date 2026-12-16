import { addDays } from './dates.ts'
import type { ExerciseId, IsoDate } from './types.ts'
import { aimedAt, isDone, resolvedRir } from './workouts.ts'
import type { DoneSet, RirTarget, WorkoutSession } from './workouts.ts'

interface DoneExercise {
  readonly sets: DoneSet[]
  readonly aimed: RirTarget | null
}

function doneIn(session: WorkoutSession, exerciseId: ExerciseId): DoneExercise | null {
  const exercise = session.exercises.find((e) => e.exerciseId === exerciseId)
  if (!exercise) return null
  const done = exercise.sets.filter(isDone)
  const sets = exercise.rir === undefined ? done : done.map((set) => ({ ...set, rir: resolvedRir(set, exercise) }))
  return sets.length === 0 ? null : { sets, aimed: exercise.target ? aimedAt(exercise.target) : null }
}

const hasDone = (session: WorkoutSession, exerciseId: ExerciseId): boolean => session.exercises.some((e) => e.exerciseId === exerciseId && e.sets.some(isDone))

function latestWithDone(sessions: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate): readonly [WorkoutSession | null, WorkoutSession | null] {
  let last: WorkoutSession | null = null
  let before: WorkoutSession | null = null
  for (const session of sessions) {
    if (session.date > date || (before !== null && session.date < before.date) || !hasDone(session, exerciseId)) continue
    if (last === null || session.date >= last.date) [last, before] = [session, last]
    else before = session
  }
  return [last, before]
}

export function lastDoneSets(sessions: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate): DoneExercise | null {
  const [last] = latestWithDone(sessions, exerciseId, date)
  return last && doneIn(last, exerciseId)
}

export function lastTwoDone(sessions: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate): readonly [DoneExercise | null, DoneExercise | null] {
  const [last, before] = latestWithDone(sessions, exerciseId, date)
  return [last && doneIn(last, exerciseId), before && doneIn(before, exerciseId)]
}

export const sessionsOn = (sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] => sessions.filter((s) => s.date === date)

export const AFTER_EFFECT_DAYS = 3

export function recentSessions(sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] {
  const from = addDays(date, -AFTER_EFFECT_DAYS)
  return sessions.filter((s) => s.date >= from && s.date < date).sort((a, b) => b.date.localeCompare(a.date))
}
