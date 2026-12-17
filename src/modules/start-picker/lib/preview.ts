import { lastDoneSets } from '../../../domain/sessions.ts'
import { roundKg } from '../../../domain/numbers.ts'
import { daysOf } from '../../../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutDayId } from '../../../domain/types.ts'
import type { RepRange, SetTarget, WorkoutState } from '../../../domain/workouts.ts'
import { blockState, startingSets } from '../../block-state/index.ts'
import { startSuggestions } from '../../suggested-target/startSuggestions.ts'

export type ChangeSinceLast = { readonly kind: 'kg'; readonly by: number } | { readonly kind: 'reps'; readonly by: number } | { readonly kind: 'same' }

export interface PreviewRow {
  readonly exerciseId: ExerciseId
  readonly sets: number
  readonly reps: RepRange
  readonly target: SetTarget | null
  readonly change: ChangeSinceLast | null
}

interface StartPreview {
  readonly rows: readonly PreviewRow[]
  readonly more: { readonly exercises: number; readonly sets: number; readonly cardioMinutes: number | null } | null
}

const SHOWN = 3

function changeOf(state: WorkoutState, exerciseId: ExerciseId, date: IsoDate, target: SetTarget): ChangeSinceLast | null {
  const last = lastDoneSets(state.sessions, exerciseId, date)?.sets.at(-1)
  if (!last) return null
  const kg = roundKg((target.kg ?? 0) - (last.kg ?? 0))
  if (kg !== 0) return { kind: 'kg', by: kg }
  const reps = target.reps - last.reps
  return reps !== 0 ? { kind: 'reps', by: reps } : { kind: 'same' }
}

export function startPreview(state: WorkoutState, dayId: WorkoutDayId, date: IsoDate): StartPreview | null {
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  if (!plan) return null
  const { block, light } = blockState(plan, state.sessions, date)
  const day = daysOf(block).find((d) => d.id === dayId)
  if (!day) return null
  const suggestions = startSuggestions(state.sessions, day, light, date)
  const all = day.exercises.map((p): PreviewRow => {
    const target = suggestions.find((s) => s.exerciseId === p.exerciseId)?.target ?? null
    return { exerciseId: p.exerciseId, sets: startingSets(p.sets, light), reps: p.reps, target, change: target && changeOf(state, p.exerciseId, date, target) }
  })
  const rest = all.slice(SHOWN)
  const cardioMinutes = day.cardio?.minutes ?? null
  const more = rest.length > 0 || cardioMinutes !== null ? { exercises: rest.length, sets: all.reduce((n, r) => n + r.sets, 0), cardioMinutes } : null
  return { rows: all.slice(0, SHOWN), more }
}
