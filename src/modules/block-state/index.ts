import type { IsoDate } from '../../domain/types.ts'
import type { WorkoutPlan, WorkoutSession } from '../../domain/workouts.ts'
import type { PainState } from './lib/pain.ts'
import { nextDay } from './lib/nextDay.ts'
import { painsIn } from './lib/pain.ts'
import { exerciseRuns } from './lib/runs.ts'
import { isLightWeek, isNextWeekLight } from './lib/lightWeeks.ts'
import { blockPosition, plannedBlock } from './lib/position.ts'
import type { BlockState } from './lib/state.ts'
import { trainingWeeks } from './lib/trainingWeeks.ts'

export { lightWeeksOf, startingSets } from './lib/lightWeeks.ts'
export type { PainState } from './lib/pain.ts'
export type { BlockChange, BlockState, DueRun, RunReview, RunState } from './lib/state.ts'

export function blockState(plan: WorkoutPlan, sessions: readonly WorkoutSession[], date: IsoDate): BlockState {
  const trained = trainingWeeks(sessions, date)
  const position = blockPosition(plan, trained, date)
  const block = plannedBlock(plan, position)
  return {
    position,
    block,
    light: isLightWeek(block, position.kind === 'inBlock' ? position.week : null),
    nextLight: isNextWeekLight(plan, position),
    nextDay: nextDay(plan, block, sessions, date),
    runs: exerciseRuns(block, sessions, trained, position.kind === 'inBlock' ? position.week : 1),
  }
}

export function painStates(plan: WorkoutPlan, sessions: readonly WorkoutSession[], today: IsoDate): PainState[] {
  const block = plannedBlock(plan, blockPosition(plan, trainingWeeks(sessions, today), today))
  return painsIn(block, sessions, today)
}
