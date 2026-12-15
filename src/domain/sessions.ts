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

export function lastDoneSets(sessions: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate): DoneExercise | null {
  let found: DoneExercise | null = null
  let foundDate: IsoDate | null = null
  for (const session of sessions) {
    if (session.date > date || (foundDate !== null && session.date < foundDate)) continue
    const done = doneIn(session, exerciseId)
    if (!done) continue
    found = done
    foundDate = session.date
  }
  return found
}

export function doneSetsLatestFirst(sessions: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate): DoneExercise[] {
  const found = sessions.flatMap((session) => {
    const done = session.date <= date ? doneIn(session, exerciseId) : null
    return done ? [{ date: session.date, done }] : []
  })
  return found.sort((a, b) => a.date.localeCompare(b.date)).reverse().map((f) => f.done)
}

export const sessionsOn = (sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] => sessions.filter((s) => s.date === date)

export const AFTER_EFFECT_DAYS = 3

export function recentSessions(sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] {
  const from = addDays(date, -AFTER_EFFECT_DAYS)
  return sessions.filter((s) => s.date >= from && s.date < date).sort((a, b) => b.date.localeCompare(a.date))
}
