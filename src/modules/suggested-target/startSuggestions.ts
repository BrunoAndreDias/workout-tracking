import type { ExerciseId, IsoDate } from '../../domain/types.ts'
import type { SetTarget, WorkoutDay, WorkoutState } from '../../domain/workouts.ts'
import { blockState } from '../block-state/index.ts'
import { repRangeOf } from './lib/repRange.ts'
import { roleRir } from './lib/rir.ts'
import { suggest } from './lib/suggest.ts'

interface ExerciseSuggestion {
  readonly exerciseId: ExerciseId
  readonly target: SetTarget
  readonly reason: string
}

export function startSuggestions(state: WorkoutState, day: WorkoutDay | null, date: IsoDate): ExerciseSuggestion[] {
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  if (!plan || day === null) return []
  const { light } = blockState(plan, state.sessions, date)
  return day.exercises.flatMap((p) => {
    const rir = roleRir(p.role, light)
    const s = suggest(state.sessions, p.exerciseId, date, rir, repRangeOf(p))
    if (!s) return []
    const target: SetTarget = { kg: s.kg, reps: s.reps, rir: rir.min, ...(rir.max > rir.min && { rirMax: rir.max }), ...(rir.light && { light: true as const }) }
    return [{ exerciseId: p.exerciseId, target, reason: s.note }]
  })
}
