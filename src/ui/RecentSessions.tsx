import { useId, useState } from 'react'
import type { ExerciseId, IsoDate, LocalDateTime } from '../domain/types.ts'
import { doneSets, knownNames } from '../domain/workouts.ts'
import { recentSessions } from '../domain/sessions.ts'
import type { AfterEffect, WorkoutSession } from '../domain/workouts.ts'
import { AfterEffects } from './AfterEffects.tsx'
import { calendarTitle, formatDaysAgo } from './format.ts'
import { ChevronIcon } from './icons.tsx'
import { DeleteSessionButton } from './DeleteSessionButton.tsx'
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
      <h3 id={titleId} className="session-title">Como está o corpo?</h3>
      {sessions.map((s) => (
        <Recent key={`${s.id} ${date}`} session={s} title={calendarTitle(s, state.plans)} date={date} nameOf={nameOf} />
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
  const forDate = new Map((session.after ?? []).filter((a) => a.date === date).map((a) => [a.exerciseId, a]))
  const earlier = (session.after ?? []).filter((a) => a.date !== date)
  const edit = (exerciseId: ExerciseId | null) => (text: string, now: LocalDateTime) =>
    dispatch({ type: 'setAfterEffect', sessionId: session.id, date, exerciseId, text, now })
  const append = (exerciseId: ExerciseId | null) => (text: string, now: LocalDateTime) =>
    dispatch({ type: 'appendNote', sessionId: session.id, target: { kind: 'after', date, exerciseId }, text, now })
  const [open, setOpen] = useState(forDate.size > 0)
  const bodyId = useId()
  const ago = formatDaysAgo(session.date, date)
  return (
    <div className="recent-session" role="group" aria-label={`${title}, ${ago}`}>
      <button type="button" className="recent-toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}>
        <span className="recent-head">
          <span className="lift-name">{title}</span>
          <span className="recent-meta">{ago}</span>
        </span>
        <span className="recent-toggle-end">
          Nota
          {!open && forDate.size > 0 && <span className="notes-dot" aria-hidden="true" />}
          <span className="recent-chevron" data-open={open}><ChevronIcon left={false} /></span>
        </span>
      </button>
      {open && (
        <div id={bodyId} className="recent-body">
          <span className="rating-label" aria-hidden="true">{BODY_FEEL}</span>
          <TimedNoteField id={null} note={forDate.get(null)?.note} label={BODY_FEEL} placeholder="Dores, cansaço, recuperação" onEdit={edit(null)} onAppend={append(null)} />
          {session.exercises.map((e) => (
            <ExerciseAfter key={e.exerciseId} name={nameOf(e.exerciseId)} sets={doneSets(e)} effect={forDate.get(e.exerciseId)} onEdit={edit(e.exerciseId)} onAppend={append(e.exerciseId)} />
          ))}
          {earlier.length > 0 && (
            <>
              <span className="rating-label">Noutros dias</span>
              <AfterEffects session={session} effects={earlier} nameOf={nameOf} />
            </>
          )}
          <DeleteSessionButton sessionId={session.id} title={title} />
        </div>
      )}
    </div>
  )
}

interface ExerciseAfterProps {
  name: string
  sets: number
  effect: AfterEffect | undefined
  onEdit: (text: string, now: LocalDateTime) => void
  onAppend: (text: string, now: LocalDateTime) => void
}

function ExerciseAfter({ name, sets, effect, onEdit, onAppend }: ExerciseAfterProps) {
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
      {open && <TimedNoteField id={noteId} note={effect?.note} label={noteOf(name)} placeholder="Dores, desconforto neste exercício" onEdit={onEdit} onAppend={onAppend} />}
    </div>
  )
}
