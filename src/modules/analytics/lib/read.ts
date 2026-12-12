import { exerciseMisses, readStoredDocument } from '../../storage/storedDocument.ts'
import type { Exercise, WorkoutPlanState, WorkoutSession } from '../../../domain/workouts.ts'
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

export function readStores(docs: StoredDocuments): ReadStores {
  const stores = { exercises: read('exercises', docs.exercises), plans: read('workoutPlans', docs.workoutPlans), sessions: read('workoutSessions', docs.workoutSessions) }
  const [miss] = exerciseMisses({ exercises: stores.exercises, workoutPlans: stores.plans, workoutSessions: stores.sessions })
  if (miss !== undefined) throw new Error(`the stored ${LABEL[miss.store]} name an unknown Exercise: ${miss.id}`)
  return stores
}
