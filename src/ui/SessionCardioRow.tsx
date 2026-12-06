import type { WorkoutSessionId } from '../domain/types.ts'
import type { PlannedCardio, SessionCardio } from '../domain/workouts.ts'
import { CountField } from './CountField.tsx'
import { CheckIcon, CloseIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  sessionId: WorkoutSessionId
  cardio: SessionCardio
  planned: PlannedCardio | undefined
}

export function SessionCardioRow({ sessionId, cardio, planned }: Props) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  return (
    <div className="lift lift-cardio" role="group" aria-label="Cardio">
      <div className="lift-head">
        <h3 className="lift-name">Cardio</h3>
        <button type="button" className="icon-btn" aria-label="Remover cardio" disabled={readOnly} onClick={() => dispatch({ type: 'removeSessionCardio', sessionId })}>
          <CloseIcon />
        </button>
      </div>
      {planned && (
        <p className="lift-note">
          <span className="lift-target">Plano {planned.minutes} min</span>
        </p>
      )}
      <div className={cardio.done ? 'cardio-row set-done' : 'cardio-row'}>
        <label className="set-field">
          <CountField value={cardio.minutes} required={false} decimal={false} min={0} placeholder="—" label="Minutos de cardio" onCommit={(minutes) => dispatch({ type: 'setSessionCardio', sessionId, minutes })} />
          <span className="unit">min</span>
        </label>
        <button
          type="button"
          className="set-tick"
          aria-pressed={cardio.done}
          aria-label="Cardio feito"
          disabled={readOnly || (!cardio.done && cardio.minutes === null)}
          onClick={() => dispatch({ type: 'setSessionCardioDone', sessionId, done: !cardio.done })}
        >
          <CheckIcon />
        </button>
      </div>
    </div>
  )
}
