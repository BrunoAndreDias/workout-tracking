import { findDay } from '../../../domain/workouts.ts'
import type { WorkoutDayId } from '../../../domain/types.ts'
import type { PlannedAtStart, SessionExercise, WorkoutDay, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'

export type SessionOrigin =
  | { readonly kind: 'free' }
  | { readonly kind: 'day'; readonly workoutDayId: WorkoutDayId; readonly dayName: string }
  | { readonly kind: 'legacyDay'; readonly workoutDayId: WorkoutDayId }

export function originOf({ workoutDayId, dayName }: Pick<WorkoutSession, 'workoutDayId' | 'dayName'>): SessionOrigin {
  if (workoutDayId === null) return { kind: 'free' }
  return dayName === undefined ? { kind: 'legacyDay', workoutDayId } : { kind: 'day', workoutDayId, dayName }
}

export const legacyDayOf = (origin: SessionOrigin, plans: readonly WorkoutPlan[]): WorkoutDay | undefined =>
  origin.kind === 'legacyDay' ? findDay(plans, origin.workoutDayId) : undefined

type ExercisePlan =
  | { readonly kind: 'planned'; readonly planned: PlannedAtStart }
  | { readonly kind: 'added' }
  | { readonly kind: 'legacy'; readonly planned: PlannedAtStart | null }

function exercisePlanOf(origin: SessionOrigin, exercise: SessionExercise, legacyDay: WorkoutDay | undefined): ExercisePlan {
  if (exercise.planned) return { kind: 'planned', planned: exercise.planned }
  switch (origin.kind) {
    case 'free':
    case 'day':
      return { kind: 'added' }
    case 'legacyDay':
      return { kind: 'legacy', planned: legacyDay?.exercises.find((p) => p.exerciseId === exercise.exerciseId) ?? null }
  }
}

export function plannedOf(origin: SessionOrigin, exercise: SessionExercise, legacyDay: WorkoutDay | undefined): PlannedAtStart | null {
  const plan = exercisePlanOf(origin, exercise, legacyDay)
  return plan.kind === 'added' ? null : plan.planned
}

export function dayNameOf(session: WorkoutSession, plans: readonly WorkoutPlan[]): string | null {
  const origin = originOf(session)
  switch (origin.kind) {
    case 'free':
      return null
    case 'day':
      return origin.dayName
    case 'legacyDay':
      return legacyDayOf(origin, plans)?.name ?? null
  }
}
