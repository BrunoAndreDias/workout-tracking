import type { Progression } from '../../../domain/progression.ts'
import { cardioFromPlan } from '../../../domain/sessionCardio.ts'
import { daysOf } from '../../../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutDayId, WorkoutSessionId } from '../../../domain/types.ts'
import { EMPTY_SET } from '../../../domain/workouts.ts'
import type { PendingSet, SessionExercise, Superset, WorkoutDay, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { blockState, lightFor, startingSets } from '../../block-state/index.ts'
import { startSuggestions } from '../../suggested-target/startSuggestions.ts'
import { SESSION_RULES } from './rules.ts'
import type { SessionRule } from './rules.ts'

type Started = { readonly kind: 'started'; readonly session: WorkoutSession } | { readonly kind: 'refused'; readonly rule: SessionRule }

interface BlockDay {
  readonly day: WorkoutDay
  readonly lightFor: (exerciseId: ExerciseId) => boolean
}

function currentBlockDay(state: WorkoutState, dayId: WorkoutDayId, date: IsoDate): BlockDay | undefined {
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  if (!plan) return undefined
  const now = blockState(plan, state.sessions, date)
  const day = daysOf(now.block).find((d) => d.id === dayId)
  return day && { day, lightFor: (id) => lightFor(now, id) }
}

function plannedSession(sessions: readonly WorkoutSession[], { day, lightFor: light }: BlockDay, date: IsoDate, id: WorkoutSessionId, progression: Progression): WorkoutSession {
  const suggestions = startSuggestions(sessions, day, light, date, progression)
  const exercises = day.exercises.map((p): SessionExercise => {
    const planned = { role: p.role, sets: p.sets, reps: p.reps }
    const count = startingSets(p.sets, light(p.exerciseId))
    const s = suggestions.find((x) => x.exerciseId === p.exerciseId)
    if (!s) return { exerciseId: p.exerciseId, sets: Array(count).fill(EMPTY_SET), planned }
    const set: PendingSet = { done: false, kg: s.target.kg, reps: s.target.reps, rir: null }
    return { exerciseId: p.exerciseId, sets: Array(count).fill(set), target: s.target, reason: s.reason, planned }
  })
  const supersets = day.supersets?.map((s): Superset => s.map((exerciseId) => ({ exerciseId, offset: 0 })))
  return { id, date, workoutDayId: day.id, dayName: day.name, exercises, ...(day.cardio && { cardio: cardioFromPlan(day.cardio) }), ...(supersets && { supersets }) }
}

export function newSession(state: WorkoutState, dayId: WorkoutDayId | null, date: IsoDate, id: WorkoutSessionId, progression: Progression): Started {
  if (dayId === null) return { kind: 'started', session: { id, date, workoutDayId: null, exercises: [] } }
  const blockDay = currentBlockDay(state, dayId, date)
  if (!blockDay) return { kind: 'refused', rule: SESSION_RULES.startedDay }
  return { kind: 'started', session: plannedSession(state.sessions, blockDay, date, id, progression) }
}
