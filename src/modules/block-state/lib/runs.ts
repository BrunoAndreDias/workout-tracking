import { mondayOf } from '../../../domain/dates.ts'
import { daysOf } from '../../../domain/splits.ts'
import { MAX_BLOCK_WEEKS } from '../../../domain/workouts.ts'
import type { WorkoutBlock } from '../../../domain/workouts.ts'
import type { RunExtension, RunState } from './state.ts'
import type { TrainingWeeks } from './trainingWeeks.ts'

export const RUN_EXTENSION = 4

const extension = (done: number): RunExtension =>
  done >= MAX_BLOCK_WEEKS ? { weeks: RUN_EXTENSION, restart: true } : { weeks: Math.min(MAX_BLOCK_WEEKS, done + RUN_EXTENSION), restart: false }

export function exerciseRuns(block: WorkoutBlock, trained: TrainingWeeks, blockWeek: number): RunState[] {
  return block.runs.map((run) => {
    const done = trained.since(mondayOf(run.since))
    const dayIds = daysOf(block).flatMap((d) => (d.exercises.some((p) => p.exerciseId === run.exerciseId) ? [d.id] : []))
    const base = { exerciseId: run.exerciseId, dayIds, weeks: run.weeks, done, week: done + 1 }
    if (run.weeks === null || done < run.weeks) return { ...base, status: 'running' }
    if (done - (blockWeek - 1) >= run.weeks) return { ...base, status: 'due', extended: extension(done) }
    return { ...base, status: 'nextBlock' }
  })
}
