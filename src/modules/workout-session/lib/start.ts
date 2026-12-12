import { cardioFromPlan } from '../../../domain/sessionCardio.ts'
import { daysOf } from '../../../domain/splits.ts'
import type { IsoDate, WorkoutDayId, WorkoutSessionId } from '../../../domain/types.ts'
import { EMPTY_SET } from '../../../domain/workouts.ts'
import type { PendingSet, SessionExercise, WorkoutDay, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { blockState } from '../../block-state/index.ts'
import { startSuggestions } from '../../suggested-target/startSuggestions.ts'

export const START_RULE = 'a started day is in the current block of the active plan'

type Started = { readonly kind: 'started'; readonly session: WorkoutSession } | { readonly kind: 'refused'; readonly rule: typeof START_RULE }

function currentBlockDay(state: WorkoutState, dayId: WorkoutDayId, date: IsoDate): WorkoutDay | undefined {
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  return plan && daysOf(blockState(plan, state.sessions, date).block).find((d) => d.id === dayId)
}

function sessionFrom(state: WorkoutState, day: WorkoutDay | null, date: IsoDate, id: WorkoutSessionId): WorkoutSession {
  const suggestions = startSuggestions(state, day, date)
  const exercises = (day?.exercises ?? []).map((p): SessionExercise => {
    const s = suggestions.find((x) => x.exerciseId === p.exerciseId)
    if (!s) return { exerciseId: p.exerciseId, sets: Array(p.sets).fill(EMPTY_SET) }
    const set: PendingSet = { done: false, kg: s.target.kg, reps: s.target.reps, rir: null }
    return { exerciseId: p.exerciseId, sets: Array(p.sets).fill(set), target: s.target, reason: s.reason }
  })
  return { id, date, workoutDayId: day?.id ?? null, exercises, ...(day?.cardio && { cardio: cardioFromPlan(day.cardio) }) }
}

export function newSession(state: WorkoutState, dayId: WorkoutDayId | null, date: IsoDate, id: WorkoutSessionId): Started {
  if (dayId === null) return { kind: 'started', session: sessionFrom(state, null, date, id) }
  const day = currentBlockDay(state, dayId, date)
  if (!day) return { kind: 'refused', rule: START_RULE }
  return { kind: 'started', session: sessionFrom(state, day, date, id) }
}
