import type { WorkoutSessionId } from '../domain/types.ts'
import type { ExerciseRow } from '../modules/workout-session/sessionCard.ts'
import { CheckIcon, CloseIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { PAIN_ITEMS, rirItems } from './scoreItems.ts'
import { ScoreRow } from './ScoreRow.tsx'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  sessionId: WorkoutSessionId
  lift: ExerciseRow
  onNote: () => void
  onClose: () => void
}

export function ExerciseEndCard({ sessionId, lift, onNote, onClose }: Props) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const { exerciseId, name, sets, rir, pain, note } = lift
  return (
    <section className="end-card" aria-label={`Como foi ${name}?`}>
      <div className="end-card-head">
        <span className="queue-tick" aria-hidden="true">
          <CheckIcon inline={false} />
        </span>
        <div className="end-card-title">
          <h3 className="end-card-name">{name}</h3>
          <p className="end-card-sub">
            {sets.length} {sets.length === 1 ? 'série' : 'séries'} · como foi?
          </p>
        </div>
        <button type="button" className="icon-btn end-card-close" aria-label={`Fechar a pergunta sobre ${name}`} onClick={onClose}>
          <CloseIcon size={18} />
        </button>
      </div>
      <ScoreRow label="RIR" hint={null} items={rirItems(lift.dial)} value={rir} disabled={readOnly} onPick={(picked) => dispatch({ type: 'setExerciseRir', sessionId, exerciseId, rir: picked })} />
      <ScoreRow label="Dor" hint={null} items={PAIN_ITEMS} value={pain} disabled={readOnly} onPick={(picked) => dispatch({ type: 'setExercisePain', sessionId, exerciseId, pain: picked })} />
      <button type="button" className="end-card-note" aria-haspopup="dialog" onClick={onNote}>
        {note ? 'Nota ✓' : '+ Nota'}
      </button>
    </section>
  )
}
