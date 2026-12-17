import { mint } from '../../../domain/brands.ts'
import type { CatalogId } from '../../../domain/catalogEntries.ts'
import { catalogById } from '../../../domain/exerciseCatalog.ts'
import { isWorkoutDayId } from '../../../domain/ids.ts'
import { resolveExercise } from '../../../domain/names.ts'
import { DEFAULT_BLOCK_WEEKS, DEFAULT_LIGHT_EVERY, DEFAULT_SETS, hasSplitDays, ROLE_REPS, ROLE_WEEKS, templateDays } from '../../../domain/splits.ts'
import type { PlanLayout } from '../../../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId } from '../../../domain/types.ts'
import type { BlockOf, Exercise, Split } from '../../../domain/workouts.ts'
import { syncRuns } from './runs.ts'

export const blockDayId = (blockId: WorkoutBlockId, index: number): WorkoutDayId => mint(`${blockId}-d${index + 1}`, isWorkoutDayId)

export function templateBlock<S extends Split>(
  split: S,
  layout: PlanLayout,
  blockId: WorkoutBlockId,
  name: string,
  since: IsoDate,
  exercises: readonly Exercise[],
  newExerciseId: (catalogId: CatalogId) => ExerciseId,
): { block: BlockOf<S>; exercises: readonly Exercise[] } | null {
  let known = exercises
  let refused = false
  const idOf = (catalogId: CatalogId): ExerciseId => {
    const fresh = newExerciseId(catalogId)
    const resolved = resolveExercise(known, catalogById(catalogId).name, fresh)
    if (resolved.kind !== 'resolved') {
      refused = true
      return fresh
    }
    known = resolved.exercises
    return resolved.id
  }
  const specs = templateDays(split, layout)
  const days = specs.map((spec, i) => ({
    id: blockDayId(blockId, i),
    name: spec.name,
    exercises: spec.slots.map((slot) => ({ exerciseId: idOf(slot.exercise), role: slot.role, sets: DEFAULT_SETS, reps: ROLE_REPS[slot.role] })),
  }))
  if (refused) return null
  if (!hasSplitDays(split, days)) throw new Error(`The ${split} template does not have its split's days`)
  const fresh = days.flatMap((d) => d.exercises.map((p) => ({ exerciseId: p.exerciseId, weeks: ROLE_WEEKS[p.role], since })))
  return { block: syncRuns({ id: blockId, name, weeks: DEFAULT_BLOCK_WEEKS, lightEvery: DEFAULT_LIGHT_EVERY, days, runs: [] }, fresh), exercises: known }
}
