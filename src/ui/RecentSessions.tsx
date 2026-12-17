import { useId, useState } from 'react'
import type { ExerciseId, IsoDate, LocalDateTime } from '../domain/types.ts'
import { doneSets, knownNames } from '../domain/workouts.ts'
import { recentSessions } from '../domain/sessions.ts'
import type { AfterEffect, WorkoutSession } from '../domain/workouts.ts'
import { AfterEffects } from './AfterEffects.tsx'
import { formatDaysAgo, formatEndFeel, sessionTitle } from './format.ts'
import { confirmRemoval, removeSessionQuestion } from './removals.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { BODY_FEEL, noteOf, setCount } from './texts.ts'
import { TimedNoteField } from './TimedNoteField.tsx'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  date: IsoDate
}

export function RecentSessions({ date }: Props) {
  const { state } = useWorkouts()
  const titleId = useId()
  const sessions = recentSessions(state.sessions, date)
  if (sessions.length === 0) return null
  const nameOf = knownNames(state.exercises)
  return (
    <section className="card session" aria-labelledby={titleId}>
      <h2 id={titleId} className="session-title">Treinos anteriores</h2>
      {sessions.map((s) => (
        <Recent key={`${s.id} ${date}`} session={s} title={sessionTitle(s, state.plans)} date={date} nameOf={nameOf} />
      ))}
    </section>
  )
}

interface RecentProps {
  session: WorkoutSession
  title: string
  date: IsoDate
  nameOf: (id: ExerciseId) => string
}

function Recent({ session, title, date, nameOf }: RecentProps) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const forDate = new Map((session.after ?? []).filter((a) => a.date === date).map((a) => [a.exerciseId, a]))
  const earlier = (session.after ?? []).filter((a) => a.date !== date)
  const edit = (exerciseId: ExerciseId | null) => (text: string, now: LocalDateTime) =>
    dispatch({ type: 'setAfterEffect', sessionId: session.id, date, exerciseId, text, now })
  const ago = formatDaysAgo(session.date, date)
  const feel = formatEndFeel(session)
  return (
    <div className="recent-session" role="group" aria-label={`${title}, ${ago}`}>
      <div className="recent-top">
        <h3 className="recent-head">
          <span className="lift-name">{title}</span>
          <span className="recent-meta">
            {ago}
            {feel !== null && ` · ${feel}`}
          </span>
        </h3>
        <button
          type="button"
          className="link-btn danger"
          disabled={readOnly}
          onClick={() => {
            if (confirmRemoval(removeSessionQuestion(title))) dispatch({ type: 'deleteSession', sessionId: session.id })
          }}
        >
          Eliminar treino
        </button>
      </div>
      <span className="rating-label" aria-hidden="true">{BODY_FEEL}</span>
      <TimedNoteField id={null} note={forDate.get(null)?.note} label={BODY_FEEL} placeholder="Dores, cansaço, recuperação" onEdit={edit(null)} />
      {session.exercises.map((e) => (
        <ExerciseAfter key={e.exerciseId} name={nameOf(e.exerciseId)} sets={doneSets(e)} effect={forDate.get(e.exerciseId)} onEdit={edit(e.exerciseId)} />
      ))}
      {earlier.length > 0 && (
        <>
          <span className="rating-label">Noutros dias</span>
          <AfterEffects session={session} effects={earlier} nameOf={nameOf} />
        </>
      )}
    </div>
  )
}

interface ExerciseAfterProps {
  name: string
  sets: number
  effect: AfterEffect | undefined
  onEdit: (text: string, now: LocalDateTime) => void
}

function ExerciseAfter({ name, sets, effect, onEdit }: ExerciseAfterProps) {
  const [open, setOpen] = useState(effect !== undefined)
  const noteId = useId()
  return (
    <div className="recent-lift">
      <div className="recent-lift-head">
        <span className="recent-lift-name">{name}</span>
        <span className="muted">{setCount(sets)}</span>
        <button type="button" className="quiet-btn" aria-label={noteOf(name)} aria-expanded={open} aria-controls={noteId} onClick={() => setOpen(!open)}>
          Nota
          {!open && effect && <span className="notes-dot" aria-hidden="true" />}
        </button>
      </div>
      {open && <TimedNoteField id={noteId} note={effect?.note} label={noteOf(name)} placeholder="Dores, desconforto neste exercício" onEdit={onEdit} />}
    </div>
  )
}
