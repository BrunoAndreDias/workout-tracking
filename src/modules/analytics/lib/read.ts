import { exerciseMisses, migratedAcrossStores, readStoredDocument } from '../../storage/storedDocument.ts'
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
      return { value: stored.value, doc: undefined }
    case 'read':
      return { value: stored.value, doc: stored.doc }
    case 'unreadable':
      throw new Error(`the stored ${LABEL[name]} could not be read`)
  }
}

export function readStores(docs: StoredDocuments): ReadStores {
  const plans = read('workoutPlans', docs.workoutPlans)
  const stores = { exercises: read('exercises', docs.exercises).value, workoutPlans: plans.value, workoutSessions: read('workoutSessions', docs.workoutSessions).value }
  const [miss] = exerciseMisses(stores)
  if (miss !== undefined) throw new Error(`the stored ${LABEL[miss.store]} name an unknown Exercise: ${miss.id}`)
  const { exercises, workoutPlans, workoutSessions } = migratedAcrossStores(stores, plans.doc) ?? stores
  return { exercises, plans: workoutPlans, sessions: workoutSessions }
}
