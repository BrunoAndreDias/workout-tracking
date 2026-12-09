import { withIdsMapped } from '../../../domain/ids.ts'
import { mapDays, withPlan } from '../../../domain/splits.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { BlockOf, PlanOf, Split, WorkoutPlan } from '../../../domain/workouts.ts'

export const mapBlocks = <S extends Split>(blocks: PlanOf<S>['blocks'], fn: (block: BlockOf<S>) => BlockOf<S>): PlanOf<S>['blocks'] => {
  const [first, ...rest] = blocks
  return [fn(first), ...rest.map(fn)]
}

export const mapPlanExercises = (plan: WorkoutPlan, mapId: (id: ExerciseId) => ExerciseId): WorkoutPlan =>
  withPlan(plan, (p) => ({
    ...p,
    blocks: mapBlocks(p.blocks, (b) => ({ ...b, days: mapDays(b, (d) => ({ ...d, exercises: withIdsMapped(d.exercises, mapId) })), runs: withIdsMapped(b.runs, mapId) })),
  }))
