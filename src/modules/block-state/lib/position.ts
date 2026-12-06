import { mondayOf } from '../../../domain/dates.ts'
import type { IsoDate } from '../../../domain/types.ts'
import type { WorkoutBlock, WorkoutPlan } from '../../../domain/workouts.ts'
import type { TrainingWeeks } from './trainingWeeks.ts'

interface BlockPosition {
  readonly block: WorkoutBlock
  readonly week: number
  readonly movedFrom: WorkoutBlock | null
}

export function blockPosition(plan: WorkoutPlan, weeks: TrainingWeeks, date: IsoDate): BlockPosition | null {
  if (!plan.start) return null
  const from = mondayOf(plan.start.since)
  if (mondayOf(date) < from) return null
  const trained = weeks.since(from)
  const blocks: readonly WorkoutBlock[] = plan.blocks
  let index = blocks.findIndex((b) => b.id === plan.start?.blockId)
  if (index < 0) return null
  let week = trained + 1
  while (week > blocks[index].weeks) {
    week -= blocks[index].weeks
    index = (index + 1) % blocks.length
  }
  const moved = week === 1 && trained > 0 && blocks.length > 1
  return { block: blocks[index], week, movedFrom: moved ? blocks[(index + blocks.length - 1) % blocks.length] : null }
}
