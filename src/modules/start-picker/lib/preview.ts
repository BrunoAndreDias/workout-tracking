import { lastDoneSets } from '../../../domain/sessions.ts'
import { roundKg } from '../../../domain/numbers.ts'
import { daysOf } from '../../../domain/splits.ts'
import type { Progression } from '../../../domain/progression.ts'
import type { ExerciseId, IsoDate, WorkoutDayId } from '../../../domain/types.ts'
import type { SetTarget, WorkoutState } from '../../../domain/workouts.ts'
import { blockState, lightFor, startingSets } from '../../block-state/index.ts'
import { startSuggestions } from '../../suggested-target/startSuggestions.ts'

export type TargetChange = { readonly kind: 'kg'; readonly by: number } | { readonly kind: 'reps'; readonly by: number }

type ChangeSinceLast = TargetChange | { readonly kind: 'same' } | { readonly kind: 'neverDone' }

export interface ChangedTarget {
  readonly exerciseId: ExerciseId
  readonly target: SetTarget
  readonly change: TargetChange
}

interface StartPreview {
  readonly exercises: number
  readonly sets: number
  readonly cardioMinutes: number | null
  readonly changed: readonly ChangedTarget[]
  readonly rest: { readonly exercises: number; readonly sameAsLast: boolean } | null
}

const SHOWN = 3

function changeOf(state: WorkoutState, exerciseId: ExerciseId, date: IsoDate, target: SetTarget | null): ChangeSinceLast {
  const last = lastDoneSets(state.sessions, exerciseId, date)?.sets.at(-1)
  if (!last || !target) return { kind: 'neverDone' }
  const kg = roundKg((target.kg ?? 0) - (last.kg ?? 0))
  if (kg !== 0) return { kind: 'kg', by: kg }
  const reps = target.reps - last.reps
  return reps !== 0 ? { kind: 'reps', by: reps } : { kind: 'same' }
}

export function startPreview(state: WorkoutState, dayId: WorkoutDayId, date: IsoDate, progression: Progression): StartPreview | null {
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  if (!plan) return null
  const now = blockState(plan, state.sessions, date)
  const day = daysOf(now.block).find((d) => d.id === dayId)
  if (!day) return null
  const light = (id: ExerciseId) => lightFor(now, id)
  const suggestions = startSuggestions(state.sessions, day, light, date, progression)
  const all = day.exercises.map((p) => {
    const target = suggestions.find((s) => s.exerciseId === p.exerciseId)?.target ?? null
    return { exerciseId: p.exerciseId, target, change: changeOf(state, p.exerciseId, date, target) }
  })
  const changing = all.flatMap(({ exerciseId, target, change }): ChangedTarget[] => (target && (change.kind === 'kg' || change.kind === 'reps') ? [{ exerciseId, target, change }] : []))
  const changed = changing.slice(0, SHOWN)
  const restCount = all.length - changed.length
  const sameAsLast = changing.length <= SHOWN && all.every((row) => row.change.kind !== 'neverDone')
  return {
    exercises: all.length,
    sets: day.exercises.reduce((n, p) => n + startingSets(p.sets, light(p.exerciseId)), 0),
    cardioMinutes: day.cardio?.minutes ?? null,
    changed,
    rest: restCount > 0 ? { exercises: restCount, sameAsLast } : null,
  }
}
