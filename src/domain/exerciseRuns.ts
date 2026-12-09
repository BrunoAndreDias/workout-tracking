import type { ExerciseId } from './types.ts'
import type { WorkoutDay } from './workouts.ts'

export const blockExercises = (block: { readonly days: readonly WorkoutDay[] }): ExerciseId[] => [...new Set(block.days.flatMap((d) => d.exercises.map((p) => p.exerciseId)))]
