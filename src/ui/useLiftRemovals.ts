import type { WorkoutSessionId } from '../domain/types.ts'
import type { ExerciseRow } from '../modules/workout-session/sessionCard.ts'
import { confirmRemoval, removeExerciseQuestion, removeSetQuestion } from './removals.ts'
import { useWorkouts } from './workoutStoreContext.ts'

export function useLiftRemovals(sessionId: WorkoutSessionId, lift: ExerciseRow) {
  const { dispatch } = useWorkouts()
  const { exerciseId, name, sets } = lift
  const lastSet = sets.length - 1
  const removeLastSet = () => {
    const set = sets[lastSet]
    if (set && confirmRemoval(removeSetQuestion(name, lastSet, set))) dispatch({ type: 'removeSet', sessionId, exerciseId, index: lastSet })
  }
  const removeExercise = () => confirmRemoval(removeExerciseQuestion(name, lift)) && dispatch({ type: 'removeSessionExercise', sessionId, exerciseId })
  return { removeLastSet, removeExercise }
}
