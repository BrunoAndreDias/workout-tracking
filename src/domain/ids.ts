import { brandGuard, mint } from './brands.ts'
import type { Guard } from './brands.ts'
import type { ExerciseId, GymId, WorkoutBlockId, WorkoutDayId, WorkoutPlanId, WorkoutSessionId } from './types.ts'

type Id = ExerciseId | WorkoutPlanId | WorkoutDayId | WorkoutBlockId | WorkoutSessionId | GymId

const nonEmpty = (text: string) => text.length > 0

export const isExerciseId = brandGuard<ExerciseId>(nonEmpty)
export const isWorkoutPlanId = brandGuard<WorkoutPlanId>(nonEmpty)
export const isWorkoutDayId = brandGuard<WorkoutDayId>(nonEmpty)
export const isWorkoutBlockId = brandGuard<WorkoutBlockId>(nonEmpty)
export const isWorkoutSessionId = brandGuard<WorkoutSessionId>(nonEmpty)
export const isGymId = brandGuard<GymId>(nonEmpty)

export const hasId = <I extends string>(items: readonly { readonly id: I }[], id: I) => items.some((item) => item.id === id)

export const newId = <T extends Id>(is: Guard<T>): T => mint(crypto.randomUUID(), is)

export const withIdsMapped = <T extends { readonly exerciseId: ExerciseId }>(rows: readonly T[], mapId: (id: ExerciseId) => ExerciseId): T[] => rows.map((r) => ({ ...r, exerciseId: mapId(r.exerciseId) }))
