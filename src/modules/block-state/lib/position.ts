import { mondayOf } from '../../../domain/dates.ts'
import type { IsoDate } from '../../../domain/types.ts'
import type { WorkoutBlock, WorkoutPlan } from '../../../domain/workouts.ts'
import { blockChange } from './changes.ts'
import type { BlockPosition } from './state.ts'
import type { TrainingWeeks } from './trainingWeeks.ts'

export function blockPosition(plan: WorkoutPlan, weeks: TrainingWeeks, date: IsoDate): BlockPosition {
  const blocks: readonly WorkoutBlock[] = plan.blocks
  const start = plan.start
  let index = start ? blocks.findIndex((b) => b.id === start.blockId) : -1
  if (!start || index < 0) return { kind: 'notStarted' }
  const from = mondayOf(start.since)
  if (mondayOf(date) < from) return { kind: 'startsLater', startBlock: blocks[index] }
  const trained = weeks.since(from)
  let week = trained + 1
  while (week > blocks[index].weeks) {
    week -= blocks[index].weeks
    index = (index + 1) % blocks.length
  }
  const block = blocks[index]
  if (week > 1 || trained === 0 || blocks.length === 1) return { kind: 'inBlock', block, week, entered: null }
  const previous = blocks[(index + blocks.length - 1) % blocks.length]
  return { kind: 'inBlock', block, week, entered: { from: previous, changes: blockChange(previous, block) } }
}

export function plannedBlock(plan: WorkoutPlan, position: BlockPosition): WorkoutBlock {
  switch (position.kind) {
    case 'notStarted':
      return plan.blocks[0]
    case 'startsLater':
      return position.startBlock
    case 'inBlock':
      return position.block
  }
}
