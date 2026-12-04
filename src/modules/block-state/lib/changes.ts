import { blockExercises } from '../../../domain/exerciseRuns.ts'
import type { WorkoutBlock } from '../../../domain/workouts.ts'
import type { BlockChange } from './state.ts'

export function blockChange(previous: WorkoutBlock, block: WorkoutBlock): BlockChange {
  const before = blockExercises(previous)
  const after = blockExercises(block)
  return { entering: after.filter((e) => !before.includes(e)), leaving: before.filter((e) => !after.includes(e)) }
}
