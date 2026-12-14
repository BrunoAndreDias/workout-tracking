import { readStoresTogether } from '../../storage/readTogether.ts'
import type { Exercise, WorkoutPlanState, WorkoutSession } from '../../../domain/workouts.ts'
import type { StoredDocuments } from './rows.ts'

interface ReadStores {
  readonly exercises: readonly Exercise[]
  readonly plans: WorkoutPlanState
  readonly sessions: readonly WorkoutSession[]
}

const LABEL = { exercises: 'Exercises', workoutPlans: 'Workout Plans', workoutSessions: 'Workout Sessions' } as const

export function readStores(docs: StoredDocuments): ReadStores {
  const { data, results } = readStoresTogether({ ...docs, equipment: null, settings: null })
  for (const name of ['workoutPlans', 'exercises', 'workoutSessions'] as const) if (results[name].kind === 'unreadable') throw new Error(`the stored ${LABEL[name]} could not be read`)
  for (const name of ['workoutPlans', 'workoutSessions'] as const) {
    const result = results[name]
    if (result.kind === 'unknownExercise') throw new Error(`the stored ${LABEL[name]} name an unknown Exercise: ${result.id}`)
  }
  return { exercises: data.exercises, plans: data.workoutPlans, sessions: data.workoutSessions }
}
