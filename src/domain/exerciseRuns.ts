import type { ExerciseId } from './types.ts'
import type { BlockOf, ExerciseRun, Split, WorkoutDay } from './workouts.ts'

export const blockExercises = (block: { readonly days: readonly WorkoutDay[] }): ExerciseId[] => [...new Set(block.days.flatMap((d) => d.exercises.map((p) => p.exerciseId)))]

export function syncRuns<S extends Split>(block: BlockOf<S>, fresh: readonly ExerciseRun[]): BlockOf<S> {
  const runs = blockExercises(block).flatMap((id) => {
    const run = block.runs.find((r) => r.exerciseId === id) ?? fresh.find((r) => r.exerciseId === id)
    return run ? [run] : []
  })
  return { ...block, runs }
}
