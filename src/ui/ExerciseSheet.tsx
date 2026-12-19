import { useCallback } from 'react'
import { ROLE_LABEL } from '../domain/splits.ts'
import type { WorkoutSessionId } from '../domain/types.ts'
import type { ExerciseRow } from '../modules/workout-session/sessionCard.ts'
import { PlusIcon } from './icons.tsx'
import { Panel } from './Panel.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { TimedNoteField } from './TimedNoteField.tsx'
import { EXERCISE, noteOf } from './texts.ts'
import { useLiftRemovals } from './useLiftRemovals.ts'
import { useWorkouts } from './workoutStoreContext.ts'
import { PAIN_ITEMS, rirItems } from './scoreItems.ts'
import { ScoreRow } from './ScoreRow.tsx'
import { LiftSetRows } from './WorkoutSessionCard.tsx'

const nothingToFold = () => undefined

interface Props {
  sessionId: WorkoutSessionId
  lift: ExerciseRow
  inSuperset: boolean
  noteFirst: boolean
  onClose: () => void
}

export function ExerciseSheet({ sessionId, lift, inSuperset, noteFirst, onClose }: Props) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const { removeLastSet, removeExercise } = useLiftRemovals(sessionId, lift)
  const focusNote = useCallback((section: HTMLElement | null) => {
    if (noteFirst) section?.querySelector('textarea')?.focus()
  }, [noteFirst])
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
          level="h3"
          hint="quantas ficaram por fazer"
          items={rirItems(lift.dial)}
          value={rir}
          disabled={readOnly}
          onPick={(picked) => dispatch({ type: 'setExerciseRir', sessionId, exerciseId, rir: picked })}
        />
        <ScoreRow label="Dor" level="h3" hint="0 nenhuma · 10 a pior" items={PAIN_ITEMS} value={pain} disabled={readOnly} onPick={(picked) => dispatch({ type: 'setExercisePain', sessionId, exerciseId, pain: picked })} />
        {painful && <p className="lift-stop" role="status">Dor acima de 5: pára este exercício.</p>}
        <section className="sheet-section" ref={focusNote}>
          <SectionTitle>Nota</SectionTitle>
          <TimedNoteField
            id={null}
            note={lift.note}
            label={noteOf(name)}
            placeholder="Dores, desconforto, como correu"
            onEdit={(text, now) => dispatch({ type: 'setExerciseNote', sessionId, exerciseId, text, now })}
            onAppend={(text, now) => dispatch({ type: 'appendNote', sessionId, target: { kind: 'exercise', exerciseId }, text, now })}
          />
        </section>
        <section className="sheet-section">
          <SectionTitle>Séries</SectionTitle>
          <LiftSetRows sessionId={sessionId} lift={lift} onFold={nothingToFold} />
        </section>
        <div className="sheet-actions">
          {inSuperset && (
            <button type="button" className="sheet-action" disabled={readOnly} onClick={() => dispatch({ type: 'leaveSuperset', sessionId, exerciseId })}>
              Tirar do superset
            </button>
          )}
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
