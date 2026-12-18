import { useId, useState } from 'react'
import { MUSCLE_GROUP_LABEL } from '../domain/anatomy.ts'
import { isExerciseId, newId } from '../domain/ids.ts'
import { decimalText, MAX_TYPED } from '../domain/numbers.ts'
import type { WorkoutSessionId } from '../domain/types.ts'
import { isPainful, knownNames } from '../domain/workouts.ts'
import type { WorkoutPlan, WorkoutSession } from '../domain/workouts.ts'
import { describeSession, foldOf, foldsAfter, NO_FOLDS } from '../modules/workout-session/sessionCard.ts'
import type { CardFolds, CardRow, ExerciseFold, ExerciseRow, FoldEvent, SessionCard } from '../modules/workout-session/sessionCard.ts'
import { AddChoice } from './AddChoice.tsx'
import { AfterEffects } from './AfterEffects.tsx'
import { CountField } from './CountField.tsx'
import { ExercisePicker } from './ExercisePicker.tsx'
import { formatSetsDone, formatSetsRun } from './format.ts'
import { CheckIcon, CloseIcon, PlusIcon } from './icons.tsx'
import { RatingScale } from './RatingScale.tsx'
import { DialButton } from './DialButton.tsx'
import type { DialItem } from './DialButton.tsx'
import { DeleteSessionButton } from './DeleteSessionButton.tsx'
import { confirmRemoval, removeExerciseQuestion, removeSetQuestion } from './removals.ts'
import { SessionCardioRow } from './SessionCardioRow.tsx'
import { TimedNoteField } from './TimedNoteField.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { CARDIO, END_FEEL, EXERCISE, noteOf } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  session: WorkoutSession
  plans: readonly WorkoutPlan[]
  light: boolean
  title: string
}

export function WorkoutSessionCard({ session, plans, light, title }: Props) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const [picking, setPicking] = useState(false)
  const [folds, setFolds] = useState<CardFolds>(NO_FOLDS)
  const { rows, tally } = describeSession(session, plans, light, knownNames(exercises))
  const sessionId = session.id
  return (
    <section id={`session-${sessionId}`} className="card session" aria-label={title}>
      <header className="session-head">
        <h2 className="session-title">{title}</h2>
        <DeleteSessionButton sessionId={sessionId} title={title} />
      </header>

      <SessionLifts sessionId={sessionId} rows={rows} folds={folds} onFold={(event) => setFolds((current) => foldsAfter(current, event))} />

      <div className="session-foot">
        {(tally.total > 0 || tally.cardioMinutes > 0) && (
          <div className="session-tally">
            {tally.total > 0 && <SetsTally done={tally.done} total={tally.total} />}
            <CardioAndMuscles cardioMinutes={tally.cardioMinutes} muscles={tally.muscles} />
          </div>
        )}
        <SessionAdd session={session} title={title} picking={picking} onPicking={setPicking} />
        <div className="rating-row" role="group" aria-label={END_FEEL}>
          <span className="rating-label">{END_FEEL}</span>
          <RatingScale label={END_FEEL} value={session.feel} onPick={(feel) => dispatch({ type: 'setSessionFeel', sessionId, feel })} />
        </div>
        <SessionAfterAndNote session={session} />
      </div>
    </section>
  )
}

interface LiftsProps {
  sessionId: WorkoutSessionId
  rows: readonly CardRow[]
  folds: CardFolds
  onFold: (event: FoldEvent) => void
}

export function SessionLifts({ sessionId, rows, folds, onFold }: LiftsProps) {
  return rows.map((row) => (row.kind === 'cardio' ? <SessionCardioRow key="cardio" sessionId={sessionId} cardio={row.cardio} /> : <Lift key={row.exercise.exerciseId} sessionId={sessionId} lift={row.exercise} fold={foldOf(folds, row.exercise)} onFold={onFold} />))
}

export function SetsTally({ done, total }: { done: number; total: number }) {
  return (
    <p className="sets-done" aria-live="polite">
      {formatSetsDone(done, total)}
    </p>
  )
}

export function CardioAndMuscles({ cardioMinutes, muscles }: Pick<SessionCard['tally'], 'cardioMinutes' | 'muscles'>) {
  return (
    <>
      {cardioMinutes > 0 && <p className="sets-done session-cardio">Cardio feito: {cardioMinutes} min</p>}
      {muscles.length > 0 && <p className="muted session-muscles">Músculos: {muscles.map((m) => `${MUSCLE_GROUP_LABEL[m.muscle]} ${decimalText(m.sets)}`).join(' · ')}</p>}
    </>
  )
}

interface AddProps {
  session: WorkoutSession
  title: string
  picking: boolean
  onPicking: (picking: boolean) => void
}

export function SessionAdd({ session, title, picking, onPicking }: AddProps) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const nameOf = knownNames(exercises)
  const sessionId = session.id
  return (
    <>
      <AddChoice
        choices={[
          { label: EXERCISE, onPick: () => onPicking(true) },
          ...(session.cardio ? [] : [{ label: CARDIO, onPick: () => dispatch({ type: 'addSessionCardio', sessionId }) }]),
        ]}
      />
      {picking && (
        <ExercisePicker
          eyebrow={title}
          current={null}
          order="sameMovement"
          exercises={exercises}
          taken={session.exercises.map((e) => nameOf(e.exerciseId))}
          onPick={(name) => dispatch({ type: 'addSessionExercise', sessionId, name, newExerciseId: newId(isExerciseId) })}
          onClose={() => onPicking(false)}
        />
      )}
    </>
  )
}

export function SessionAfterAndNote({ session }: { session: WorkoutSession }) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const sessionId = session.id
  return (
    <>
      {session.after && (
        <div className="after" role="group" aria-label="Depois do treino">
          <span className="rating-label">Depois do treino</span>
          <AfterEffects session={session} effects={session.after} nameOf={knownNames(exercises)} />
        </div>
      )}
      <TimedNoteField
        id={null}
        note={session.note}
        label="Notas do treino"
        placeholder="Como correu o treino, ajustes"
        onEdit={(text, now) => dispatch({ type: 'setSessionNote', sessionId, text, now })}
      />
    </>
  )
}

const rirItems = (dial: ExerciseRow['dial']): DialItem[] => {
  const top = dial.at(-1)?.rir
  return dial.map(({ rir, inTarget }) => ({ value: rir, text: rir === top ? `${rir}+` : String(rir), tone: inTarget ? 'target' : null }))
}

const PAIN_SCORES = 11

const PAIN_ITEMS: readonly DialItem[] = Array.from({ length: PAIN_SCORES }, (_, pain) => ({ value: pain, text: String(pain), tone: isPainful(pain) ? 'alarm' : null }))

interface LiftProps {
  sessionId: WorkoutSessionId
  lift: ExerciseRow
  fold: ExerciseFold
  onFold: (event: FoldEvent) => void
}

function Lift({ sessionId, lift, fold, onFold }: LiftProps) {
  const { dispatch } = useWorkouts()
  const { exerciseId, name, sets, done, complete, rir, dial, dialStart, pain, painful, target } = lift
  const rirDial = rirItems(dial)
  const [noteOpen, setNoteOpen] = useState(lift.note !== undefined)
  const readOnly = useReadOnly()
  const noteId = useId()

  if (fold === 'folded') {
    return (
      <div className="lift lift-done" role="group" aria-label={name}>
        <button type="button" className="lift-summary" aria-expanded="false" onClick={() => onFold({ type: 'reopen', exerciseId })}>
          <span className="lift-name">{name}</span>
          <span className="lift-check">
            {pain !== null && <span className={painful ? 'lift-pain lift-pain-alarm' : 'lift-pain'}>Dor {pain}</span>}
            <span className="lift-sets-done">{formatSetsRun(sets)}</span>
            <CheckIcon inline />
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className="lift" role="group" aria-label={name}>
      <div className="lift-head">
        <h3 className="lift-name">{name}</h3>
        <span className="lift-controls">
          <DialButton
            className="rir-lift"
            label={`RIR de ${name}`}
            text={rir === null ? 'RIR' : String(rir)}
            value={rir}
            start={dialStart}
            items={rirDial}
            clearText="— nenhum"
            disabled={readOnly}
            onPick={(picked) => dispatch({ type: 'setExerciseRir', sessionId, exerciseId, rir: picked })}
          />
          <DialButton
            className={painful ? 'pain-lift pain-alarm' : 'pain-lift'}
            label={`Dor de ${name}`}
            text={pain === null ? 'Dor' : `Dor ${pain}`}
            value={pain}
            start={0}
            items={PAIN_ITEMS}
            clearText="— nenhuma"
            disabled={readOnly}
            onPick={(picked) => dispatch({ type: 'setExercisePain', sessionId, exerciseId, pain: picked })}
          />
          <span className="lift-count">
            {done}/{sets.length}
          </span>
          {complete && (
            <button
              type="button"
              className="quiet-btn"
              aria-expanded="true"
              onClick={() => onFold({ type: 'close', exerciseId })}
            >
              Fechar
            </button>
          )}
          <button type="button" className="icon-btn" aria-label={`Remover ${name}`} disabled={readOnly} onClick={() => confirmRemoval(removeExerciseQuestion(name, lift)) && dispatch({ type: 'removeSessionExercise', sessionId, exerciseId })}>
            <CloseIcon size={16} />
          </button>
        </span>
      </div>
      {painful && <p className="lift-stop" role="status">Dor acima de 5: pára este exercício.</p>}
      {target && (
        <div className="lift-note">
          {target.change && <p className="lift-change">{target.change}</p>}
          {target.quiet && <p className="lift-target">{target.quiet}</p>}
        </div>
      )}
      <ol className="sets">
        {sets.map((set, index) => (
          <li key={index} className={set.done ? 'set-row set-done' : 'set-row'}>
            <span className="set-num">{index + 1}</span>
            <label className="set-field">
              <CountField value={set.kg} required={false} decimal min={0} max={MAX_TYPED} placeholder="—" label={`Kg da série ${index + 1} de ${name}`} onCommit={(kg) => dispatch({ type: 'setSetKg', sessionId, exerciseId, index, kg })} />
              <span className="unit">kg ×</span>
            </label>
            <label className="set-field">
              <CountField placeholder={null} value={set.reps} required={false} decimal={false} min={0} max={MAX_TYPED} label={`Repetições da série ${index + 1} de ${name}`} onCommit={(reps) => dispatch({ type: 'setSetReps', sessionId, exerciseId, index, reps })} />
            </label>
            <DialButton
              className={`rir-set rir-from-${set.rirFrom}`}
              label={`RIR da série ${index + 1} de ${name}`}
              text={set.resolvedRir === null ? '' : String(set.resolvedRir)}
              value={set.resolvedRir}
              start={dialStart}
              items={rirDial}
              clearText="= exercício"
              disabled={readOnly}
              onPick={(picked) => dispatch({ type: 'setSetRir', sessionId, exerciseId, index, rir: picked })}
            />
            <button
              type="button"
              className="set-tick"
              aria-pressed={set.done}
              aria-label={`Série ${index + 1} de ${name} feita`}
              disabled={readOnly || !set.canTick}
              onClick={() => {
                onFold({ type: 'tick', lift, index })
                dispatch({ type: 'setSetDone', sessionId, exerciseId, index, done: !set.done })
              }}
            >
              <CheckIcon inline={false} />
            </button>
            {index === sets.length - 1 && (
              <button type="button" className="icon-btn" aria-label={`Remover série ${index + 1} de ${name}`} disabled={readOnly} onClick={() => confirmRemoval(removeSetQuestion(name, index, set)) && dispatch({ type: 'removeSet', sessionId, exerciseId, index })}>
                <CloseIcon size={14} />
              </button>
            )}
          </li>
        ))}
      </ol>
      <div className="lift-actions">
        <button type="button" className="text-btn" aria-label={`Adicionar série a ${name}`} disabled={readOnly} onClick={() => dispatch({ type: 'addSet', sessionId, exerciseId })}>
          <PlusIcon size={16} />
          Série
        </button>
        <button type="button" className="quiet-btn" aria-label={noteOf(name)} aria-expanded={noteOpen} aria-controls={noteId} onClick={() => setNoteOpen(!noteOpen)}>
          Nota
          {!noteOpen && lift.note && <span className="notes-dot" aria-hidden="true" />}
        </button>
      </div>
      {noteOpen && (
        <TimedNoteField
          id={noteId}
          note={lift.note}
          label={noteOf(name)}
          placeholder="Dores, desconforto, como correu"
          onEdit={(text, now) => dispatch({ type: 'setExerciseNote', sessionId, exerciseId, text, now })}
        />
      )}
    </div>
  )
}

