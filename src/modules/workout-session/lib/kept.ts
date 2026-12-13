import { findDay } from '../../../domain/workouts.ts'
import type { PlannedAtStart, SessionExercise, WorkoutDay, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'

export function plannedOf(exercise: SessionExercise, day: WorkoutDay | undefined): PlannedAtStart | null {
  return exercise.planned ?? day?.exercises.find((p) => p.exerciseId === exercise.exerciseId) ?? null
}

export function dayNameOf(session: WorkoutSession, plans: readonly WorkoutPlan[]): string | null {
  if (session.dayName !== undefined) return session.dayName
  return session.workoutDayId === null ? null : (findDay(plans, session.workoutDayId)?.name ?? null)
}
