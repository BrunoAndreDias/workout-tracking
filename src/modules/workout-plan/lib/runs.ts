import { blockExercises } from '../../../domain/exerciseRuns.ts'
import type { BlockOf, ExerciseRun, Split } from '../../../domain/workouts.ts'

export function syncRuns<S extends Split>(block: BlockOf<S>, fresh: readonly ExerciseRun[]): BlockOf<S> {
  const runs = blockExercises(block).flatMap((id) => {
    const run = block.runs.find((r) => r.exerciseId === id) ?? fresh.find((r) => r.exerciseId === id)
    return run ? [run] : []
  })
  return runs.length === block.runs.length && runs.every((r, i) => r === block.runs[i]) ? block : { ...block, runs }
}
