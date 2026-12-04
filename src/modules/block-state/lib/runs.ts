import { mondayOf } from '../../../domain/dates.ts'
import { daysOf } from '../../../domain/splits.ts'
import type { ExerciseId, WorkoutDayId } from '../../../domain/types.ts'
import { MAX_BLOCK_WEEKS } from '../../../domain/workouts.ts'
import type { PlannedExercise, WorkoutBlock } from '../../../domain/workouts.ts'
import type { ExerciseRun } from './state.ts'
import type { TrainingWeeks } from './trainingWeeks.ts'

export const RUN_EXTENSION = 4

interface RunCount {
  readonly exerciseId: ExerciseId
  readonly dayIds: readonly WorkoutDayId[]
  readonly weeks: number | null
  readonly done: number
}

function weeksDone(planned: PlannedExercise, trained: TrainingWeeks): number {
  const from = planned.since ?? trained.firstDone(planned.exerciseId)
  return from === null ? 0 : trained.since(mondayOf(from))
}

const shorter = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.min(a, b))

function withStatus(run: RunCount, blockWeek: number): ExerciseRun {
  const base = { ...run, week: run.done + 1 }
  if (run.weeks === null || run.done < run.weeks) return { ...base, status: 'running' }
  if (run.done - (blockWeek - 1) >= run.weeks) return { ...base, status: 'due', extended: Math.min(MAX_BLOCK_WEEKS, run.done + RUN_EXTENSION) }
  return { ...base, status: 'nextBlock' }
}

export function exerciseRuns(block: WorkoutBlock, trained: TrainingWeeks, blockWeek: number): ExerciseRun[] {
  const runs = new Map<ExerciseId, RunCount>()
  for (const day of daysOf(block)) {
    for (const p of day.exercises) {
      const known = runs.get(p.exerciseId)
      const done = weeksDone(p, trained)
      runs.set(
        p.exerciseId,
        known === undefined
          ? { exerciseId: p.exerciseId, dayIds: [day.id], weeks: p.weeks, done }
          : { exerciseId: p.exerciseId, dayIds: [...known.dayIds, day.id], weeks: shorter(known.weeks, p.weeks), done: Math.max(known.done, done) },
      )
    }
  }
  return [...runs.values()].map((r) => withStatus(r, blockWeek))
}
