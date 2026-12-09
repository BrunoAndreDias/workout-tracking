import { parseExercises, parseWorkoutSessions } from '../../../domain/workoutStorage.ts'
import { isRetiredPlans, parseWorkoutPlans } from '../../workout-plan/plansDocument.ts'
import type { Exercise, WorkoutPlanState, WorkoutSession } from '../../../domain/workouts.ts'
import type { StoredDocuments } from './rows.ts'

interface ReadStores {
  readonly exercises: readonly Exercise[]
  readonly plans: WorkoutPlanState
  readonly sessions: readonly WorkoutSession[]
}

function read<T>(doc: unknown, label: string, parse: (raw: unknown) => T | null, fresh: T): T {
  if (doc === undefined) return fresh
  const value = parse(doc)
  if (value === null) throw new Error(`the stored ${label} could not be read`)
  return value
}

export const readStores = (docs: StoredDocuments): ReadStores => ({
  exercises: read(docs.exercises, 'Exercises', parseExercises, []),
  plans: read(isRetiredPlans(docs.workoutPlans) ? undefined : docs.workoutPlans, 'Workout Plans', parseWorkoutPlans, { plans: [], activePlanId: null }),
  sessions: read(docs.workoutSessions, 'Workout Sessions', parseWorkoutSessions, []),
})
