import { useId, useState } from 'react'
import { MUSCLE_GROUP_LABEL } from '../domain/anatomy.ts'
import { isExerciseId, newId } from '../domain/ids.ts'
import { decimalText, MAX_TYPED, rangeText } from '../domain/numbers.ts'
import type { ExerciseId, WorkoutSessionId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import type { WorkoutDay, WorkoutSession } from '../domain/workouts.ts'
import { describeSession, finishedAfterTick } from '../modules/workout-session/sessionCard.ts'
import type { ExerciseRow } from '../modules/workout-session/sessionCard.ts'
import { AddChoice } from './AddChoice.tsx'
import { AfterEffects } from './AfterEffects.tsx'
import { CountField } from './CountField.tsx'
import { ExercisePicker } from './ExercisePicker.tsx'
import { formatPlanned, formatSetsDone } from './format.ts'
import { CheckIcon, CloseIcon, PlusIcon } from './icons.tsx'
import { RatingScale } from './RatingScale.tsx'
import { RirDialButton } from './RirDial.tsx'
import { confirmRemoval, removeExerciseQuestion, removeSetQuestion } from './removals.ts'
import { SessionCardioRow } from './SessionCardioRow.tsx'
import { TimedNoteField } from './TimedNoteField.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { CARDIO, END_FEEL, EXERCISE, noteOf, quoted, setCount } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  session: WorkoutSession
  day: WorkoutDay | undefined
  light: boolean
  title: string
}

export function WorkoutSessionCard({ session, day, light, title }: Props) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const [picking, setPicking] = useState(false)
  const [finished, setFinished] = useState<ExerciseId | null>(null)
  const readOnly = useReadOnly()
  const nameOf = knownNames(exercises)
  const { rows, tally } = describeSession(session, day, light, nameOf)
  const { done, total, cardioMinutes, muscles } = tally
  const sessionId = session.id
  return (
    <section className="card session" aria-label={title}>
      <header className="session-head">
        <h2 className="session-title">{title}</h2>
        <button
          type="button"
          className="link-btn danger"
          disabled={readOnly}
          onClick={() => {
            if (window.confirm(`Eliminar o treino ${quoted(title)}?`)) dispatch({ type: 'deleteSession', sessionId })
          }}
        >
          Eliminar treino
        </button>
      </header>

      {rows.map((row) =>
        row.kind === 'cardio' ? <SessionCardioRow key="cardio" sessionId={sessionId} cardio={row.cardio} /> : <Lift key={row.exercise.exerciseId} sessionId={sessionId} lift={row.exercise} justFinished={finished === row.exercise.exerciseId} onTick={(index) => setFinished(finishedAfterTick(finished, row.exercise, index))} onFold={() => setFinished(null)} />,
      )}

      <div className="session-foot">
        {(total > 0 || cardioMinutes > 0) && (
          <div className="session-tally">
            {total > 0 && (
              <p className="sets-done" aria-live="polite">
                {formatSetsDone(done, total)}
              </p>
            )}
            {cardioMinutes > 0 && <p className="sets-done session-cardio">Cardio feito: {cardioMinutes} min</p>}
            {muscles.length > 0 && <p className="muted session-muscles">Músculos: {muscles.map((m) => `${MUSCLE_GROUP_LABEL[m.muscle]} ${decimalText(m.sets)}`).join(' · ')}</p>}
          </div>
        )}
        <AddChoice
          choices={[
            { label: EXERCISE, onPick: () => setPicking(true) },
            ...(session.cardio ? [] : [{ label: CARDIO, onPick: () => dispatch({ type: 'addSessionCardio', sessionId }) }]),
          ]}
        />
        {picking && (
          <ExercisePicker
            eyebrow={title}
            current={null}
            exercises={exercises}
            taken={session.exercises.map((e) => nameOf(e.exerciseId))}
            onPick={(name) => dispatch({ type: 'addSessionExercise', sessionId, name, newExerciseId: newId(isExerciseId) })}
            onClose={() => setPicking(false)}
          />
        )}
        <p className="hint muted">Sem kg é peso corporal. <CheckIcon inline /> marca a série feita como está.</p>
        <div className="rating-row" role="group" aria-label={END_FEEL}>
          <span className="rating-label">{END_FEEL}</span>
          <RatingScale label={END_FEEL} value={session.feel} onPick={(feel) => dispatch({ type: 'setSessionFeel', sessionId, feel })} />
        </div>
        {session.after && (
          <div className="after" role="group" aria-label="Depois do treino">
            <span className="rating-label">Depois do treino</span>
            <AfterEffects session={session} effects={session.after} nameOf={nameOf} />
          </div>
        )}
        <TimedNoteField
          id={null}
          note={session.note}
          label="Notas do treino"
          placeholder="Como correu o treino, ajustes"
          onEdit={(text, now) => dispatch({ type: 'setSessionNote', sessionId, text, now })}
        />
      </div>
    </section>
  )
}

interface LiftProps {
  sessionId: WorkoutSessionId
  lift: ExerciseRow
  justFinished: boolean
  onTick: (index: number) => void
  onFold: () => void
}

function Lift({ sessionId, lift, justFinished, onTick, onFold }: LiftProps) {
  const { dispatch } = useWorkouts()
  const { exerciseId, name, sets, done, complete, rir, rirTarget, dial, dialStart, planned: plan, reason: note } = lift
  const [noteOpen, setNoteOpen] = useState(lift.note !== undefined)
  const [reopened, setReopened] = useState(false)
  const readOnly = useReadOnly()
  const noteId = useId()

  if (complete && !reopened && !justFinished) {
    return (
      <div className="lift lift-done" role="group" aria-label={name}>
        <button type="button" className="lift-summary" aria-expanded="false" onClick={() => setReopened(true)}>
          <span className="lift-name">{name}</span>
          <span className="lift-check"><CheckIcon inline />{setCount(sets.length)}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="lift" role="group" aria-label={name}>
      <div className="lift-head">
        <h3 className="lift-name">{name}</h3>
        <RirDialButton
          className="rir-lift"
          label={`RIR de ${name}`}
          text={rir === null ? 'RIR' : String(rir)}
          value={rir}
          start={dialStart}
          dial={dial}
          clearText="— nenhum"
          disabled={readOnly}
          onPick={(picked) => dispatch({ type: 'setExerciseRir', sessionId, exerciseId, rir: picked })}
        />
        <span className="lift-count">
          {done}/{sets.length}
        </span>
        {complete && (
          <button
            type="button"
            className="quiet-btn"
            aria-expanded="true"
            onClick={() => {
              setReopened(false)
              if (justFinished) onFold()
            }}
          >
            Fechar
          </button>
        )}
        <button type="button" className="icon-btn" aria-label={`Remover ${name}`} disabled={readOnly} onClick={() => confirmRemoval(removeExerciseQuestion(name, lift)) && dispatch({ type: 'removeSessionExercise', sessionId, exerciseId })}>
          <CloseIcon size={16} />
        </button>
      </div>
      {(plan || note) && (
        <p className="lift-note">
          {plan && <span className="lift-target">Plano {formatPlanned(plan)}{rirTarget && ` · alvo RIR ${rangeText(rirTarget)}`}{note ? '. ' : ''}</span>}
          {note}
        </p>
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
            <RirDialButton
              className={`rir-set rir-from-${set.rirFrom}`}
              label={`RIR da série ${index + 1} de ${name}`}
              text={set.resolvedRir === null ? '' : String(set.resolvedRir)}
              value={set.resolvedRir}
              start={dialStart}
              dial={dial}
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
                onTick(index)
                dispatch({ type: 'setSetDone', sessionId, exerciseId, index, done: !set.done })
              }}
            >
              <CheckIcon inline={false} />
            </button>
            <button type="button" className="icon-btn" aria-label={`Remover série ${index + 1} de ${name}`} disabled={readOnly} onClick={() => confirmRemoval(removeSetQuestion(name, index, set)) && dispatch({ type: 'removeSet', sessionId, exerciseId, index })}>
              <CloseIcon size={14} />
            </button>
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

