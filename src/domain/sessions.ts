import { addDays } from './dates.ts'
import type { ExerciseId, IsoDate } from './types.ts'
import { aimedAt, isDone } from './workouts.ts'
import type { DoneSet, RirTarget, WorkoutSession } from './workouts.ts'

interface DoneExercise {
  readonly sets: DoneSet[]
  readonly aimed: RirTarget | null
}

function doneIn(session: WorkoutSession, exerciseId: ExerciseId): DoneExercise | null {
  const exercise = session.exercises.find((e) => e.exerciseId === exerciseId)
  const sets = exercise?.sets.filter(isDone) ?? []
  return sets.length === 0 ? null : { sets, aimed: exercise?.target ? aimedAt(exercise.target) : null }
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

// Every session up to `date` with done sets of the Exercise, the latest first; on one date the one logged last comes first, as in lastDoneSets.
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
