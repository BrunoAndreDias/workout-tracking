import { useLayoutEffect, useRef, useState } from 'react'
import { knownNames } from '../domain/workouts.ts'
import type { ExerciseId } from '../domain/types.ts'
import type { WorkoutSession } from '../domain/workouts.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'
import { describeSession } from '../modules/workout-session/sessionCard.ts'
import { currentPick, currentRow, dockAction, endedExercise, pickAfterTick, pickOf, queueAround, startingPick } from '../modules/workout-session/sessionFocus.ts'
import type { FocusPick } from '../modules/workout-session/sessionFocus.ts'
import { restoredPick, rememberPick } from './focusPick.ts'
import { ExerciseEndCard } from './ExerciseEndCard.tsx'
import { ExerciseSheet } from './ExerciseSheet.tsx'
import { FinishScreen } from './FinishScreen.tsx'
import { CurrentCardio, CurrentExercise } from './FocusCurrent.tsx'
import { FocusBar } from './FocusBar.tsx'
import { FocusQueue } from './FocusQueue.tsx'
import { confirmRemoval, removeSessionQuestion } from './removals.ts'
import { SessionDock } from './SessionDock.tsx'
import { SessionPicker } from './WorkoutSessionCard.tsx'
import { useSettings } from './settingsContext.ts'
import { useRestView } from './useRestClock.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  session: WorkoutSession
  light: (exerciseId: ExerciseId) => boolean
  title: string
  rest: Rest | null
  onNudge: (seconds: number) => void
  onSkip: () => void
  onBack: () => void
  onDeleted: () => void
  onConclude: () => void
}

export function FocusSession({ session, light, title, rest, onNudge, onSkip, onBack, onDeleted, onConclude }: Props) {
  const { state, dispatch } = useWorkouts()
  const { state: { progression } } = useSettings()
  const { rows, tally } = describeSession(session, state.plans, light, progression.rir, knownNames(state.exercises))
  const [chosen, setChosen] = useState<FocusPick | null>(() => restoredPick(session.id) ?? startingPick(rows))
  const [picking, setPicking] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [sheetFor, setSheetFor] = useState<ExerciseId | null>(null)
  const [sheetOnNote, setSheetOnNote] = useState(false)
  const closedFor = useRef<ExerciseId | null>(null)
  const openSheet = (exerciseId: ExerciseId) => {
    setSheetOnNote(false)
    setSheetFor(exerciseId)
  }
  const closeSheet = () => {
    closedFor.current = sheetFor
    setSheetFor(null)
  }
  useLayoutEffect(() => {
    const exerciseId = closedFor.current
    if (sheetFor !== null || exerciseId === null) return
    closedFor.current = null
    if (document.activeElement !== null && document.activeElement !== document.body) return
    document.querySelector<HTMLElement>(`button[data-exercise-id="${CSS.escape(exerciseId)}"]`)?.focus()
  }, [sheetFor])
  const [seen, setSeen] = useState({ session, rows })
  const [ended, setEnded] = useState<ExerciseId | null>(null)
  if (seen.session !== session) {
    setSeen({ session, rows })
    setEnded(endedExercise(seen.rows, rows, ended))
  }
  const current = currentPick(rows, chosen)
  const row = currentRow(rows, current)
  const sheetRow = rows.find((r) => r.kind === 'exercise' && r.exercise.exerciseId === sheetFor)
  const endedRow = rows.find((r) => r.kind === 'exercise' && r.exercise.exerciseId === ended)
  if (sheetFor !== null && sheetRow === undefined) setSheetFor(null)
  const queue = queueAround(rows, current)
  const action = dockAction(rows, current)
  const { now, view } = useRestView(rest)
  const resting = rest !== null && view !== null && action.kind !== 'finish'
  const sessionId = session.id
  const choose = (pick: FocusPick | null) => {
    setChosen(pick)
    rememberPick(sessionId, pick)
  }

  const pickFromList = (pick: FocusPick) => {
    choose(pick)
    window.scrollTo({ top: 0 })
  }

  const tick = () => {
    if (current === null) return
    switch (action.kind) {
      case 'set':
        if (current.kind === 'exercise') dispatch({ type: 'setSetDone', sessionId, exerciseId: current.exerciseId, index: action.setNumber - 1, done: true })
        choose(pickAfterTick(rows, current))
        return
      case 'cardio':
        dispatch({ type: 'setSessionCardioDone', sessionId, done: true })
        choose(pickAfterTick(rows, current))
        return
      case 'continue':
      case 'finish':
        return
    }
  }
  const carryOn = () => {
    const [first] = queue.upNext
    if (first) pickFromList(pickOf(first))
  }
  const remove = () => {
    if (!confirmRemoval(removeSessionQuestion(title))) return
    dispatch({ type: 'deleteSession', sessionId })
    onDeleted()
  }

  if (finishing) return <FinishScreen session={session} title={title} onBack={() => setFinishing(false)} onConclude={onConclude} />
  return (
    <section id={`session-${sessionId}`} className="focus-session" aria-label={title}>
      <FocusBar
        title={title}
        done={tally.done}
        total={tally.total}
        hasCardio={session.cardio !== undefined}
        onBack={onBack}
        onAddExercise={() => setPicking(true)}
        onAddCardio={() => dispatch({ type: 'addSessionCardio', sessionId })}
        onFinish={() => setFinishing(true)}
        onDelete={remove}
      />
      <div className="focus-list">
        {endedRow?.kind === 'exercise' && endedRow.exercise.done === endedRow.exercise.sets.length && (
          <ExerciseEndCard
            sessionId={sessionId}
            lift={endedRow.exercise}
            onNote={() => {
              setSheetOnNote(true)
              setSheetFor(endedRow.exercise.exerciseId)
            }}
            onClose={() => setEnded(null)}
          />
        )}
        {row?.kind === 'exercise' && <CurrentExercise key={row.exercise.exerciseId} sessionId={sessionId} lift={row.exercise} resting={resting} onOpenSheet={() => openSheet(row.exercise.exerciseId)} />}
        {row?.kind === 'cardio' && <CurrentCardio key="cardio" sessionId={sessionId} cardio={row.cardio} resting={resting} />}
        <FocusQueue queue={queue} onPick={pickFromList} onOpenSheet={openSheet} />
        <SessionPicker session={session} title={title} picking={picking} onPicking={setPicking} />
      </div>
      {sheetRow?.kind === 'exercise' && <ExerciseSheet sessionId={sessionId} lift={sheetRow.exercise} noteFirst={sheetOnNote} onClose={closeSheet} />}
      <SessionDock action={action} rest={rest} now={now} view={view} onTick={tick} onContinue={carryOn} onFinish={() => setFinishing(true)} onNudge={onNudge} onSkip={onSkip} />
    </section>
  )
}
