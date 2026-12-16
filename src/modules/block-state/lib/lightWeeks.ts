import type { WorkoutBlock, WorkoutPlan } from '../../../domain/workouts.ts'
import type { BlockPosition } from './state.ts'

export const isLightWeek = (block: WorkoutBlock, week: number | null): boolean =>
  block.lightEvery !== null && (week === null ? block.lightEvery === 1 : week % block.lightEvery === 0)

export const lightWeeksOf = (block: WorkoutBlock): number[] => Array.from({ length: block.weeks }, (_, i) => i + 1).filter((week) => isLightWeek(block, week))

export const startingSets = (planned: number, light: boolean): number => (light ? Math.max(1, Math.round((planned * 2) / 3)) : planned)

export function isNextWeekLight(plan: WorkoutPlan, position: BlockPosition): boolean {
  if (position.kind !== 'inBlock') return false
  if (position.week < position.block.weeks) return isLightWeek(position.block, position.week + 1)
  const blocks: readonly WorkoutBlock[] = plan.blocks
  const next = blocks[(blocks.indexOf(position.block) + 1) % blocks.length]
  return isLightWeek(next, 1)
}
