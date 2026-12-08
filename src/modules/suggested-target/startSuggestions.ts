import type { ExerciseId, IsoDate, WorkoutDayId } from '../../domain/types.ts'
import { daysOf } from '../../domain/splits.ts'
import type { SetTarget, WorkoutState } from '../../domain/workouts.ts'
import { blockState } from '../block-state/index.ts'
import { repRangeOf } from './lib/repRange.ts'
import { roleRir } from './lib/rir.ts'
import { suggest } from './lib/suggest.ts'

interface ExerciseSuggestion {
  readonly exerciseId: ExerciseId
  readonly target: SetTarget
  readonly reason: string
}

export function startSuggestions(state: WorkoutState, dayId: WorkoutDayId | null, date: IsoDate): ExerciseSuggestion[] {
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  if (!plan || dayId === null) return []
  const { block, light } = blockState(plan, state.sessions, date)
  const day = daysOf(block).find((d) => d.id === dayId)
  return (day?.exercises ?? []).flatMap((p) => {
    const rir = roleRir(p.role, light)
    const s = suggest(state.sessions, p.exerciseId, date, rir, repRangeOf(p))
    if (!s) return []
    const target: SetTarget = { kg: s.kg, reps: s.reps, rir: rir.min, ...(rir.max > rir.min && { rirMax: rir.max }), ...(rir.light && { light: true as const }) }
    return [{ exerciseId: p.exerciseId, target, reason: s.note }]
  })
}
