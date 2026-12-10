import { MAX_TYPED } from '../domain/numbers.ts'
import type { WorkoutSessionId } from '../domain/types.ts'
import type { CardioRow } from '../modules/workout-session/sessionCard.ts'
import { CountField } from './CountField.tsx'
import { CheckIcon, CloseIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { confirmRemoval, removeCardioQuestion } from './removals.ts'
import { CARDIO, CARDIO_MINUTES } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  sessionId: WorkoutSessionId
  cardio: CardioRow
}

export function SessionCardioRow({ sessionId, cardio }: Props) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  return (
    <div className="lift lift-cardio" role="group" aria-label={CARDIO}>
      <div className="lift-head">
        <h3 className="lift-name">{CARDIO}</h3>
        <button type="button" className="icon-btn" aria-label="Remover cardio" disabled={readOnly} onClick={() => confirmRemoval(removeCardioQuestion(cardio.minutes)) && dispatch({ type: 'removeSessionCardio', sessionId })}>
          <CloseIcon size={16} />
        </button>
      </div>
      <div className={cardio.done ? 'cardio-row set-done' : 'cardio-row'}>
        <label className="set-field">
          <CountField value={cardio.minutes} required={false} decimal={false} min={0} max={MAX_TYPED} placeholder="—" label={CARDIO_MINUTES} onCommit={(minutes) => dispatch({ type: 'setSessionCardio', sessionId, minutes })} />
          <span className="unit">min</span>
        </label>
        <button
          type="button"
          className="set-tick"
          aria-pressed={cardio.done}
          aria-label="Cardio feito"
          disabled={readOnly || !cardio.canTick}
          onClick={() => dispatch({ type: 'setSessionCardioDone', sessionId, done: !cardio.done })}
        >
          <CheckIcon inline={false} />
        </button>
      </div>
    </div>
  )
}
