import { createContext, useContext } from 'react'
import type { Dispatch } from 'react'
import type { WorkoutState } from '../domain/workouts.ts'
import type { WorkoutAction } from '../modules/page-data/pageData.ts'

interface WorkoutStore {
  readonly state: WorkoutState
  readonly dispatch: Dispatch<WorkoutAction>
}

export const WorkoutStoreContext = createContext<WorkoutStore | null>(null)

export function useWorkouts(): WorkoutStore {
  const store = useContext(WorkoutStoreContext)
  if (!store) throw new Error('useWorkouts must be used inside a WorkoutStoreContext provider')
  return store
}
