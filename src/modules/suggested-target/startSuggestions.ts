import type { ExerciseSuggestion } from '../../domain/sessions.ts'
import type { IsoDate, WorkoutDayId } from '../../domain/types.ts'
import { findDay } from '../../domain/workouts.ts'
import type { SetTarget, WorkoutState } from '../../domain/workouts.ts'
import { blockState } from '../block-state/index.ts'
import { roleRir } from './lib/rir.ts'
import { suggest } from './lib/suggest.ts'

export function startSuggestions(state: WorkoutState, dayId: WorkoutDayId | null, date: IsoDate): ExerciseSuggestion[] {
  const day = dayId === null ? undefined : findDay(state.plans, dayId)
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  const light = plan ? blockState(plan, state.sessions, date).light : false
  return (day?.exercises ?? []).flatMap((p) => {
    const rir = roleRir(p.role, light)
    const s = suggest(state.sessions, p.exerciseId, date, rir, p.reps)
    if (!s) return []
    const target: SetTarget = { kg: s.kg, reps: s.reps, rir: rir.min, ...(rir.max > rir.min && { rirMax: rir.max }), ...(rir.light && { light: true as const }) }
    return [{ exerciseId: p.exerciseId, kg: s.kg, reps: s.reps, target, reason: s.note }]
  })
}
