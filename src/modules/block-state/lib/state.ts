import type { ExerciseId, WorkoutDayId } from '../../../domain/types.ts'
import type { WorkoutBlock, WorkoutDay } from '../../../domain/workouts.ts'

export interface BlockChange {
  readonly entering: readonly ExerciseId[]
  readonly leaving: readonly ExerciseId[]
}

interface RunFields {
  readonly exerciseId: ExerciseId
  readonly dayIds: readonly WorkoutDayId[]
  readonly weeks: number | null
  readonly done: number
  readonly week: number
}

export type DueRun = RunFields & { readonly status: 'due'; readonly extended: number }

export type ExerciseRun = (RunFields & { readonly status: 'running' | 'nextBlock' }) | DueRun

export interface BlockState {
  readonly block: WorkoutBlock
  readonly week: number | null
  readonly movedFrom: WorkoutBlock | null
  readonly changes: BlockChange | null
  readonly light: boolean
  readonly nextDay: WorkoutDay
  readonly runs: readonly ExerciseRun[]
}
