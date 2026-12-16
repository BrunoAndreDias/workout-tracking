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

export interface RunExtension {
  readonly weeks: number
  readonly restart: boolean
}

export type DueRun = RunFields & { readonly status: 'due'; readonly extended: RunExtension }

export type RunState = (RunFields & { readonly status: 'running' | 'nextBlock' }) | DueRun

interface BlockEntry {
  readonly from: WorkoutBlock
  readonly changes: BlockChange
}

export type BlockPosition =
  | { readonly kind: 'notStarted' }
  | { readonly kind: 'startsLater'; readonly startBlock: WorkoutBlock }
  | { readonly kind: 'inBlock'; readonly block: WorkoutBlock; readonly week: number; readonly entered: BlockEntry | null }

export interface BlockState {
  readonly position: BlockPosition
  readonly block: WorkoutBlock
  readonly light: boolean
  readonly nextLight: boolean
  readonly nextDay: WorkoutDay
  readonly runs: readonly RunState[]
}
