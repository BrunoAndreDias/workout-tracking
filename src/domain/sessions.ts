import { addDays } from './dates.ts'
import type { ExerciseId, IsoDate } from './types.ts'
import { aimedAt, isDone } from './workouts.ts'
import type { DoneSet, RirTarget, WorkoutSession } from './workouts.ts'

export function lastDoneSets(sessions: readonly WorkoutSession[], exerciseId: ExerciseId, date: IsoDate): { sets: DoneSet[]; aimed: RirTarget | null } | null {
  let found: { sets: DoneSet[]; aimed: RirTarget | null } | null = null
  let foundDate: IsoDate | null = null
  for (const session of sessions) {
    if (session.date > date || (foundDate !== null && session.date < foundDate)) continue
    const exercise = session.exercises.find((e) => e.exerciseId === exerciseId)
    const sets = exercise?.sets.filter(isDone) ?? []
    if (sets.length === 0) continue
    found = { sets, aimed: exercise?.target ? aimedAt(exercise.target) : null }
    foundDate = session.date
  }
  return found
}

export const sessionsOn = (sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] => sessions.filter((s) => s.date === date)

export const AFTER_EFFECT_DAYS = 3

export function recentSessions(sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] {
  const from = addDays(date, -AFTER_EFFECT_DAYS)
  return sessions.filter((s) => s.date >= from && s.date < date).sort((a, b) => b.date.localeCompare(a.date))
}
