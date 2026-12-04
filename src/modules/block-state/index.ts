import type { IsoDate } from '../../domain/types.ts'
import type { WorkoutPlan, WorkoutSession } from '../../domain/workouts.ts'
import { blockChange } from './lib/changes.ts'
import { nextDay } from './lib/nextDay.ts'
import { exerciseRuns } from './lib/runs.ts'
import { blockPosition } from './lib/position.ts'
import type { BlockState } from './lib/state.ts'
import { trainingWeeks } from './lib/trainingWeeks.ts'

export { RUN_EXTENSION } from './lib/runs.ts'
export type { BlockChange, DueRun, ExerciseRun } from './lib/state.ts'

export function blockState(plan: WorkoutPlan, sessions: readonly WorkoutSession[], date: IsoDate): BlockState {
  const trained = trainingWeeks(sessions, date)
  const position = blockPosition(plan, trained, date)
  const block = position?.block ?? plan.blocks[0]
  const movedFrom = position?.movedFrom ?? null
  return {
    block,
    week: position?.week ?? null,
    movedFrom,
    changes: movedFrom && blockChange(movedFrom, block),
    light: block.light,
    nextDay: nextDay(plan, block, sessions, date),
    runs: exerciseRuns(block, trained, position?.week ?? 1),
  }
}
