import { findDay } from '../../../domain/workouts.ts'
import type { WorkoutDayId } from '../../../domain/types.ts'
import type { PlannedAtStart, SessionExercise, WorkoutDay, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'

export type SessionOrigin =
  | { readonly kind: 'free' }
  | { readonly kind: 'day'; readonly workoutDayId: WorkoutDayId; readonly dayName: string }
  | { readonly kind: 'legacyDay'; readonly workoutDayId: WorkoutDayId; readonly day: WorkoutDay | undefined }

export function originOf({ workoutDayId, dayName }: Pick<WorkoutSession, 'workoutDayId' | 'dayName'>, plans: readonly WorkoutPlan[]): SessionOrigin {
  if (workoutDayId === null) return { kind: 'free' }
  if (dayName !== undefined) return { kind: 'day', workoutDayId, dayName }
  return { kind: 'legacyDay', workoutDayId, day: findDay(plans, workoutDayId) }
}

type ExercisePlan =
  | { readonly kind: 'planned'; readonly planned: PlannedAtStart }
  | { readonly kind: 'added' }
  | { readonly kind: 'legacy'; readonly planned: PlannedAtStart | null }

function exercisePlanOf(origin: SessionOrigin, exercise: SessionExercise): ExercisePlan {
  if (exercise.planned) return { kind: 'planned', planned: exercise.planned }
  switch (origin.kind) {
    case 'free':
    case 'day':
      return { kind: 'added' }
    case 'legacyDay':
      return { kind: 'legacy', planned: origin.day?.exercises.find((p) => p.exerciseId === exercise.exerciseId) ?? null }
  }
}

export function plannedOf(origin: SessionOrigin, exercise: SessionExercise): PlannedAtStart | null {
  const plan = exercisePlanOf(origin, exercise)
  return plan.kind === 'added' ? null : plan.planned
}

export function dayNameOf(origin: SessionOrigin): string | null {
  switch (origin.kind) {
    case 'free':
      return null
    case 'day':
      return origin.dayName
    case 'legacyDay':
      return origin.day?.name ?? null
  }
}
