import { cardioFromPlan } from '../../../domain/sessionCardio.ts'
import type { IsoDate, WorkoutSessionId } from '../../../domain/types.ts'
import { EMPTY_SET } from '../../../domain/workouts.ts'
import type { PendingSet, SessionExercise, WorkoutDay, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import { startSuggestions } from '../../suggested-target/startSuggestions.ts'

export function newSession(state: WorkoutState, day: WorkoutDay | null, date: IsoDate, id: WorkoutSessionId): WorkoutSession {
  const suggestions = startSuggestions(state, day?.id ?? null, date)
  const exercises = (day?.exercises ?? []).map((p): SessionExercise => {
    const s = suggestions.find((x) => x.exerciseId === p.exerciseId)
    if (!s) return { exerciseId: p.exerciseId, sets: Array(p.sets).fill(EMPTY_SET) }
    const set: PendingSet = { done: false, kg: s.target.kg, reps: s.target.reps, rir: null }
    return { exerciseId: p.exerciseId, sets: Array(p.sets).fill(set), target: s.target, reason: s.reason }
  })
  return { id, date, workoutDayId: day?.id ?? null, exercises, ...(day?.cardio && { cardio: cardioFromPlan(day.cardio) }) }
}
