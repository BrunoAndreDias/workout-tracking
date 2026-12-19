import { ROLE_LABEL } from '../domain/splits.ts'
import type { WorkoutSessionId } from '../domain/types.ts'
import type { ExerciseRow } from '../modules/workout-session/sessionCard.ts'
import type { DialItem } from './DialButton.tsx'
import { PlusIcon } from './icons.tsx'
import { Panel } from './Panel.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { TimedNoteField } from './TimedNoteField.tsx'
import { EXERCISE, noteOf } from './texts.ts'
import { useLiftRemovals } from './useLiftRemovals.ts'
import { useWorkouts } from './workoutStoreContext.ts'
import { LiftSetRows, PAIN_ITEMS, rirItems } from './WorkoutSessionCard.tsx'

const nothingToFold = () => undefined

interface Props {
  sessionId: WorkoutSessionId
  lift: ExerciseRow
  onClose: () => void
}

/** Below 900 px, everything an Exercise holds besides the set in hand: RIR, Dor, Nota, its sets and its removals. */
export function ExerciseSheet({ sessionId, lift, onClose }: Props) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const { removeLastSet, removeExercise } = useLiftRemovals(sessionId, lift)
  const { exerciseId, name, role, sets, rir, pain, painful, target } = lift
  const head = (
    <div className="sheet-target">
      {target?.aim && <p className="sheet-aim">{target.aim}</p>}
      {target?.last && <p className="sheet-last">{target.last}</p>}
    </div>
  )
  return (
    <Panel eyebrow={role === null ? EXERCISE : ROLE_LABEL[role]} title={name} head={head} onClose={onClose} onEscape={null}>
      <div className="panel-body exercise-sheet">
        <ScoreRow
          label="RIR"
          hint="quantas ficaram por fazer"
          items={rirItems(lift.dial)}
          value={rir}
          disabled={readOnly}
          onPick={(picked) => dispatch({ type: 'setExerciseRir', sessionId, exerciseId, rir: picked })}
        />
        <ScoreRow label="Dor" hint="0 nenhuma · 10 a pior" items={PAIN_ITEMS} value={pain} disabled={readOnly} onPick={(picked) => dispatch({ type: 'setExercisePain', sessionId, exerciseId, pain: picked })} />
        {painful && <p className="lift-stop" role="status">Dor acima de 5: pára este exercício.</p>}
        <section className="sheet-section">
          <SectionTitle>Nota</SectionTitle>
          <TimedNoteField
            id={null}
            note={lift.note}
            label={noteOf(name)}
            placeholder="Dores, desconforto, como correu"
            onEdit={(text, now) => dispatch({ type: 'setExerciseNote', sessionId, exerciseId, text, now })}
          />
        </section>
        <section className="sheet-section">
          <SectionTitle>Séries</SectionTitle>
          <LiftSetRows sessionId={sessionId} lift={lift} onFold={nothingToFold} />
        </section>
        <div className="sheet-actions">
          <button type="button" className="sheet-action" disabled={readOnly} onClick={() => dispatch({ type: 'addSet', sessionId, exerciseId })}>
            <PlusIcon size={16} />
            Adicionar série
          </button>
          {sets.length > 0 && (
            <button type="button" className="sheet-action sheet-remove" disabled={readOnly} onClick={removeLastSet}>
              Remover última série
            </button>
          )}
          <button type="button" className="sheet-action sheet-remove" disabled={readOnly} onClick={() => removeExercise()}>
            Remover {name}
          </button>
        </div>
      </div>
    </Panel>
  )
}

function SectionTitle({ children }: { children: string }) {
  return <h3 className="sheet-title">{children}</h3>
}

interface ScoreProps {
  label: string
  hint: string
  items: readonly DialItem[]
  value: number | null
  disabled: boolean
  onPick: (value: number | null) => void
}

/** One button per value: a tap picks it, a tap on the picked one clears it. */
function ScoreRow({ label, hint, items, value, disabled, onPick }: ScoreProps) {
  const top = items.at(-1)?.value ?? 0
  const picked = value === null ? null : Math.min(value, top)
  return (
    <div className="sheet-section" role="group" aria-label={label}>
      <div className="sheet-title-row">
        <h3 className="sheet-title">{label}</h3>
        <span className="sheet-hint">{hint}</span>
      </div>
      <div className="score-row">
        {items.map(({ value: item, text, tone }) => (
          <button key={item} type="button" className={tone === null ? 'score-btn' : `score-btn score-${tone}`} aria-pressed={picked === item} disabled={disabled} onClick={() => onPick(picked === item ? null : item)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}
