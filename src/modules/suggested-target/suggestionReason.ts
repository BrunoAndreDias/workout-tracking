import { ROLE_REPS } from '../../domain/splits.ts'
import { aimedAt } from '../../domain/workouts.ts'
import type { PlannedExercise, SessionExercise, WorkoutSession } from '../../domain/workouts.ts'
import { suggest } from './lib/suggest.ts'

function sessionsBefore(sessions: readonly WorkoutSession[], session: WorkoutSession): WorkoutSession[] {
  const index = sessions.indexOf(session)
  return sessions.filter((s, i) => s.date < session.date || (s.date === session.date && i < index))
}

export function suggestionReason(sessions: readonly WorkoutSession[], session: WorkoutSession, exercise: SessionExercise, planned: PlannedExercise | undefined): string | null {
  if (!exercise.target) return null
  const range = planned?.reps ?? ROLE_REPS.isolation
  return suggest(sessionsBefore(sessions, session), exercise.exerciseId, session.date, aimedAt(exercise.target), range)?.note ?? null
}
