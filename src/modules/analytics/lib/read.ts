import { readStoredDocument } from '../../storage/storedDocument.ts'
import { planExerciseIds, sessionExerciseIds, unknownExerciseId } from '../../../domain/workouts.ts'
import type { Exercise, WorkoutPlanState, WorkoutSession } from '../../../domain/workouts.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { StoredDocuments } from './rows.ts'

interface ReadStores {
  readonly exercises: readonly Exercise[]
  readonly plans: WorkoutPlanState
  readonly sessions: readonly WorkoutSession[]
}

const LABEL = { exercises: 'Exercises', workoutPlans: 'Workout Plans', workoutSessions: 'Workout Sessions' } as const

function read<N extends keyof typeof LABEL>(name: N, text: string | null) {
  const stored = readStoredDocument(name, text)
  switch (stored.kind) {
    case 'absent':
    case 'retired':
    case 'read':
      return stored.value
    case 'unreadable':
      throw new Error(`the stored ${LABEL[name]} could not be read`)
  }
}

function known(exercises: readonly Exercise[], name: keyof typeof LABEL, ids: readonly ExerciseId[]): void {
  const unknown = unknownExerciseId(exercises, ids)
  if (unknown !== undefined) throw new Error(`the stored ${LABEL[name]} name an unknown Exercise: ${unknown}`)
}

export function readStores(docs: StoredDocuments): ReadStores {
  const stores = { exercises: read('exercises', docs.exercises), plans: read('workoutPlans', docs.workoutPlans), sessions: read('workoutSessions', docs.workoutSessions) }
  known(stores.exercises, 'workoutPlans', planExerciseIds(stores.plans.plans))
  known(stores.exercises, 'workoutSessions', sessionExerciseIds(stores.sessions))
  return stores
}
