import type { ExerciseId } from '../../../domain/types.ts'
import type { WorkoutBlock, WorkoutPlan } from '../../../domain/workouts.ts'
import { isLightAt, lightOfWeek } from './earlyLight.ts'
import type { LightMark, WeekLight } from './earlyLight.ts'
import type { BlockPosition } from './state.ts'

export const lightWeeksOf = (block: WorkoutBlock, marks: readonly LightMark[]): number[] =>
  Array.from({ length: block.weeks }, (_, i) => i + 1).filter((week) => isLightAt(lightOfWeek(block, week, marks)))

export const partialLightWeeksOf = (block: WorkoutBlock, marks: readonly LightMark[]): number[] =>
  Array.from({ length: block.weeks }, (_, i) => i + 1).filter((week) => {
    const light = lightOfWeek(block, week, marks)
    return !light.all && light.exerciseIds.length > 0
  })

export const naturalLightWeeks = (block: WorkoutBlock): number[] => lightWeeksOf(block, [])

export const startingSets = (planned: number, light: boolean): number => (light ? Math.max(1, Math.round((planned * 2) / 3)) : planned)

export const isLightFor = (light: WeekLight, exerciseId: ExerciseId): boolean => light.all || light.exerciseIds.includes(exerciseId)

export function isNextWeekLight(plan: WorkoutPlan, position: BlockPosition, marks: readonly LightMark[], upcoming: boolean): boolean {
  if (position.kind !== 'inBlock') return false
  if (position.week < position.block.weeks) return isLightAt(lightOfWeek(position.block, position.week + 1, marks))
  const blocks: readonly WorkoutBlock[] = plan.blocks
  const next = blocks[(blocks.indexOf(position.block) + 1) % blocks.length]
  return upcoming || lightOfWeek(next, 1, []).all
}
