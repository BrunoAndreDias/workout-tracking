import { addDays } from './dates.ts'
import type { ExerciseId, IsoDate, WorkoutSessionId } from './types.ts'
import { plannedToLogged } from './sessionCardio.ts'
import { aimedAt, EMPTY_SET, isDone } from './workouts.ts'
import type { DoneSet, PendingSet, RirTarget, SessionExercise, SetTarget, WorkoutDay, WorkoutSession } from './workouts.ts'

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

export interface ExerciseSuggestion {
  readonly exerciseId: ExerciseId
  readonly target: SetTarget
  readonly reason: string
}

export function startSession(id: WorkoutSessionId, date: IsoDate, day: WorkoutDay | null, suggestions: readonly ExerciseSuggestion[]): WorkoutSession {
  const exercises = (day?.exercises ?? []).map((p): SessionExercise => {
    const s = suggestions.find((x) => x.exerciseId === p.exerciseId)
    if (!s) return { exerciseId: p.exerciseId, sets: Array(p.sets).fill(EMPTY_SET) }
    const set: PendingSet = { done: false, kg: s.target.kg, reps: s.target.reps, rir: null }
    return { exerciseId: p.exerciseId, sets: Array(p.sets).fill(set), target: s.target, reason: s.reason }
  })
  return { id, date, workoutDayId: day?.id ?? null, exercises, ...(day?.cardio && { cardio: plannedToLogged(day.cardio) }) }
}

export const sessionsOn = (sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] => sessions.filter((s) => s.date === date)

export const AFTER_EFFECT_DAYS = 3

export function recentSessions(sessions: readonly WorkoutSession[], date: IsoDate): WorkoutSession[] {
  const from = addDays(date, -AFTER_EFFECT_DAYS)
  return sessions.filter((s) => s.date >= from && s.date < date).sort((a, b) => b.date.localeCompare(a.date))
}
