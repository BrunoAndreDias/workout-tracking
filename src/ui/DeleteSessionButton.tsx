import type { WorkoutSessionId } from '../domain/types.ts'
import { confirmRemoval, removeSessionQuestion } from './removals.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  sessionId: WorkoutSessionId
  title: string
}

export function DeleteSessionButton({ sessionId, title }: Props) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  return (
    <button
      type="button"
      className="link-btn danger"
      disabled={readOnly}
      onClick={() => {
        if (confirmRemoval(removeSessionQuestion(title))) dispatch({ type: 'deleteSession', sessionId })
      }}
    >
      Eliminar treino
    </button>
  )
}
