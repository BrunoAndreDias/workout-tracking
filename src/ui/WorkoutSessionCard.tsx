import { useId, useState } from 'react'
import { MUSCLE_LABEL } from '../domain/exerciseCatalog.ts'
import { MUSCLES } from '../domain/catalogEntries.ts'
import { doneMuscleSets } from '../domain/muscles.ts'
import { isExerciseId, newId } from '../domain/ids.ts'
import type { ExerciseId, WorkoutSessionId } from '../domain/types.ts'
import { doneSets, loggedCounts, nameLookup } from '../domain/workouts.ts'
import { countedCardioMinutes } from '../domain/sessionCardio.ts'
import { cardioRows } from '../domain/cardioRows.ts'
import { rirInTarget } from '../modules/suggested-target/rirInTarget.ts'
import type { PlannedExercise, SessionExercise, WorkoutDay, WorkoutSession } from '../domain/workouts.ts'
import type { SetValues } from '../domain/workoutReducer.ts'
import { AddChoice } from './AddChoice.tsx'
import { AfterEffects } from './AfterEffects.tsx'
import { CountField } from './CountField.tsx'
import { ExercisePicker } from './ExercisePicker.tsx'
import { formatPlanned, formatSetsDone, plural, quoted } from './format.ts'
import { CheckIcon, CloseIcon, PlusIcon } from './icons.tsx'
import { RatingScale } from './RatingScale.tsx'
import { SessionCardioRow } from './SessionCardioRow.tsx'
import { TimedNoteField } from './TimedNoteField.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { CARDIO, EXERCISE } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  session: WorkoutSession
  day: WorkoutDay | undefined
  title: string
}

export function WorkoutSessionCard({ session, day, title }: Props) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const [picking, setPicking] = useState(false)
  const readOnly = useReadOnly()
  const nameOf = nameLookup(exercises)
  const trained = doneMuscleSets([session], nameOf).muscles
  const muscles = MUSCLES.filter((m) => (trained.get(m) ?? 0) > 0)
  const planned = new Map<ExerciseId, PlannedExercise>(day?.exercises.map((p) => [p.exerciseId, p]))
  const sessionId = session.id
  const total = session.exercises.reduce((n, e) => n + e.sets.length, 0)
  const done = loggedCounts(session).sets
  const cardioMinutes = countedCardioMinutes(session)
  const current = session.exercises.find((e) => e.sets.some((s) => !s.done))?.exerciseId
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

      {cardioRows(session).map((row) => {
        if (row.kind === 'cardio') return <SessionCardioRow key="cardio" sessionId={sessionId} cardio={row.cardio} />
        const { exercise } = row
        const plan = planned.get(exercise.exerciseId)
        const note = exercise.reason ?? null
        return (
          <Lift
            key={exercise.exerciseId}
            sessionId={sessionId}
            exercise={exercise}
            name={nameOf(exercise.exerciseId)}
            plan={plan}
            note={note}
            current={exercise.exerciseId === current}
          />
        )
      })}

      <div className="session-foot">
        {(total > 0 || cardioMinutes > 0) && (
          <div className="session-tally">
            {total > 0 && (
              <p className="sets-done" aria-live="polite">
                {formatSetsDone(done, total)}
              </p>
            )}
            {cardioMinutes > 0 && <p className="sets-done session-cardio">Cardio feito: {cardioMinutes} min</p>}
            {muscles.length > 0 && <p className="muted session-muscles">Músculos: {muscles.map((m) => `${MUSCLE_LABEL[m]} ${trained.get(m)}`).join(' · ')}</p>}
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
        <div className="rating-row" role="group" aria-label="No fim do treino">
          <span className="rating-label">No fim do treino</span>
          <RatingScale label="No fim do treino" value={session.feel} onPick={(feel) => dispatch({ type: 'setSessionFeel', sessionId, feel })} />
        </div>
        {session.after && (
          <div className="after" role="group" aria-label="Depois do treino">
            <span className="rating-label">Depois do treino</span>
            <AfterEffects session={session} effects={session.after} nameOf={nameOf} />
          </div>
        )}
        <TimedNoteField
          note={session.note}
          label="Notas do treino"
          placeholder="Como correu o treino, ajustes"
          onEdit={(text, now) => dispatch({ type: 'setSessionNote', sessionId, text, now })}
        />
      </div>
    </section>
  )
}

const RIR_CHIPS = [0, 1, 2, 3, 4, 5] as const
const TOP_RIR = RIR_CHIPS[RIR_CHIPS.length - 1]

interface LiftProps {
  sessionId: WorkoutSessionId
  exercise: SessionExercise
  name: string
  plan: PlannedExercise | undefined
  note: string | null
  current: boolean
}

function Lift({ sessionId, exercise, name, plan, note, current }: LiftProps) {
  const { dispatch } = useWorkouts()
  const { exerciseId, sets, target } = exercise
  const [noteOpen, setNoteOpen] = useState(exercise.note !== undefined)
  const [reopened, setReopened] = useState(false)
  const readOnly = useReadOnly()
  const noteId = useId()
  const done = doneSets(exercise)
  const complete = sets.length > 0 && done === sets.length
  const active = sets.findIndex((s) => !s.done)
  const edit = (index: number, set: SetValues) => dispatch({ type: 'setSet', sessionId, exerciseId, index, set })

  if (complete && !reopened) {
    return (
      <div className="lift lift-done" role="group" aria-label={name}>
        <button type="button" className="lift-summary" aria-expanded="false" onClick={() => setReopened(true)}>
          <span className="lift-name">{name}</span>
          <span className="lift-check"><CheckIcon inline />{plural(sets.length, 'série', 'séries')}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="lift" role="group" aria-label={name}>
      <div className="lift-head">
        <h3 className="lift-name">{name}</h3>
        <span className="lift-count">
          {done}/{sets.length}
        </span>
        {complete && (
          <button type="button" className="quiet-btn" aria-expanded="true" onClick={() => setReopened(false)}>
            Fechar
          </button>
        )}
        <button type="button" className="icon-btn" aria-label={`Remover ${name}`} disabled={readOnly} onClick={() => dispatch({ type: 'removeSessionExercise', sessionId, exerciseId })}>
          <CloseIcon />
        </button>
      </div>
      {(plan || note) && (
        <p className="lift-note">
          {plan && <span className="lift-target">Plano {formatPlanned(plan)}{note ? '. ' : ''}</span>}
          {note}
        </p>
      )}
      <ol className="sets">
        {sets.map((set, index) => (
          <li key={index} className={set.done ? 'set-row set-done' : 'set-row'}>
            <span className="set-num">{index + 1}</span>
            <label className="set-field">
              <CountField value={set.kg} required={false} decimal min={0} placeholder="—" label={`Kg da série ${index + 1} de ${name}`} onCommit={(kg) => edit(index, { kg, reps: set.reps, rir: set.rir })} />
              <span className="unit">kg ×</span>
            </label>
            <label className="set-field">
              <CountField value={set.reps} required={false} decimal={false} min={0} label={`Repetições da série ${index + 1} de ${name}`} onCommit={(reps) => edit(index, { kg: set.kg, reps, rir: set.rir })} />
            </label>
            <span className="set-rir">{set.rir !== null && `RIR ${set.rir}`}</span>
            <button
              type="button"
              className="set-tick"
              aria-pressed={set.done}
              aria-label={`Série ${index + 1} de ${name} feita`}
              disabled={readOnly || (!set.done && set.reps === null)}
              onClick={() => dispatch({ type: 'setSetDone', sessionId, exerciseId, index, done: !set.done })}
            >
              <CheckIcon />
            </button>
            <button type="button" className="icon-btn" aria-label={`Remover série ${index + 1} de ${name}`} disabled={readOnly} onClick={() => dispatch({ type: 'removeSet', sessionId, exerciseId, index })}>
              <CloseIcon size={14} />
            </button>
          </li>
        ))}
      </ol>
      {current && active !== -1 && (
        <div className="rir-chips" role="group" aria-label={`RIR da série ${active + 1} de ${name}`}>
          <span className="unit">RIR</span>
          {RIR_CHIPS.map((r) => (
            <button
              key={r}
              type="button"
              className={target && rirInTarget(r, target) ? 'filter-chip rir-chip rir-target' : 'filter-chip rir-chip'}
              aria-pressed={sets[active].rir === r}
              disabled={readOnly}
              aria-label={`RIR ${r === TOP_RIR ? `${TOP_RIR} ou mais` : r} na série ${active + 1} de ${name}`}
              onClick={() => edit(active, { kg: sets[active].kg, reps: sets[active].reps, rir: sets[active].rir === r ? null : r })}
            >
              {r === TOP_RIR ? `${TOP_RIR}+` : r}
            </button>
          ))}
        </div>
      )}
      <div className="lift-actions">
        <button type="button" className="text-btn" aria-label={`Adicionar série a ${name}`} disabled={readOnly} onClick={() => dispatch({ type: 'addSet', sessionId, exerciseId })}>
          <PlusIcon />
          Série
        </button>
        <button type="button" className="quiet-btn" aria-label={`Nota de ${name}`} aria-expanded={noteOpen} aria-controls={noteId} onClick={() => setNoteOpen(!noteOpen)}>
          Nota
          {!noteOpen && exercise.note && <span className="notes-dot" aria-hidden="true" />}
        </button>
      </div>
      {noteOpen && (
        <TimedNoteField
          id={noteId}
          note={exercise.note}
          label={`Nota de ${name}`}
          placeholder="Dores, desconforto, como correu"
          onEdit={(text, now) => dispatch({ type: 'setExerciseNote', sessionId, exerciseId, text, now })}
        />
      )}
    </div>
  )
}

