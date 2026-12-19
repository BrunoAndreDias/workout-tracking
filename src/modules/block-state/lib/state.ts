import type { ExerciseId, WorkoutDayId } from '../../../domain/types.ts'
import type { WorkoutBlock, WorkoutDay } from '../../../domain/workouts.ts'
import type { DayAge } from './selectedDay.ts'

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
  readonly keptWeek: number | null
  readonly principal: boolean
}

export type RunReview = { readonly kind: 'stalled'; readonly weeks: number } | { readonly kind: 'length' }

export type DueRun = RunFields & { readonly status: 'due'; readonly review: RunReview }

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
  readonly lightExercises: readonly ExerciseId[]
  readonly nextLight: boolean
  readonly lightWeeks: readonly number[]
  readonly partialLightWeeks: readonly number[]
  readonly days: readonly DayAge[]
  readonly selectedDay: WorkoutDay
  readonly runs: readonly RunState[]
}
