import type { ExerciseId, WorkoutSessionId } from '../domain/types.ts'
import type { ExerciseRow } from '../modules/workout-session/sessionCard.ts'
import { CheckIcon, CloseIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { PAIN_ITEMS, rirItems } from './scoreItems.ts'
import { ScoreRow } from './ScoreRow.tsx'
import { plural } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  sessionId: WorkoutSessionId
  lifts: readonly ExerciseRow[]
  onNote: (exerciseId: ExerciseId) => void
  onClose: () => void
}

function Answers({ sessionId, lift, level, onNote }: { sessionId: WorkoutSessionId; lift: ExerciseRow; level: 'h3' | 'h5'; onNote: () => void }) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const { exerciseId, rir, pain, note } = lift
  return (
    <>
      <ScoreRow label="RIR" level={level} hint={null} items={rirItems(lift.dial)} value={rir} disabled={readOnly} onPick={(picked) => dispatch({ type: 'setExerciseRir', sessionId, exerciseId, rir: picked })} />
      <ScoreRow label="Dor" level={level} hint={null} items={PAIN_ITEMS} value={pain} disabled={readOnly} onPick={(picked) => dispatch({ type: 'setExercisePain', sessionId, exerciseId, pain: picked })} />
      <button type="button" className="end-card-note" aria-haspopup="dialog" onClick={onNote}>
        {note ? 'Nota ✓' : '+ Nota'}
      </button>
    </>
  )
}

export function ExerciseEndCard({ sessionId, lifts, onNote, onClose }: Props) {
  const [first] = lifts
  if (first === undefined) return null
  const together = lifts.length > 1
  const title = together ? 'Superset feito' : first.name
  const label = together ? 'Como foi o superset?' : `Como foi ${first.name}?`
  const sets = lifts.reduce((n, lift) => n + lift.sets.length, 0)
  return (
    <section className="end-card" aria-label={label}>
      <div className="end-card-head">
        <span className="queue-tick" aria-hidden="true">
          <CheckIcon inline={false} />
        </span>
        <div className="end-card-title">
          <h3 className="end-card-name">{title}</h3>
          <p className="end-card-sub">{plural(sets, 'série', 'séries')} · como foi?</p>
        </div>
        <button type="button" className="icon-btn end-card-close" aria-label={together ? 'Fechar a pergunta sobre o superset' : `Fechar a pergunta sobre ${first.name}`} onClick={onClose}>
          <CloseIcon size={18} />
        </button>
      </div>
      {together ? (
        lifts.map((lift) => (
          <section key={lift.exerciseId} className="end-card-lift" aria-label={lift.name}>
            <h4 className="end-card-lift-name">{lift.name}</h4>
            <Answers sessionId={sessionId} lift={lift} level="h5" onNote={() => onNote(lift.exerciseId)} />
          </section>
        ))
      ) : (
        <Answers sessionId={sessionId} lift={first} level="h3" onNote={() => onNote(first.exerciseId)} />
      )}
    </section>
  )
}
