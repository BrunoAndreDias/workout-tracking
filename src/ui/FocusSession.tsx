import { useLayoutEffect, useRef, useState } from 'react'
import { knownNames } from '../domain/workouts.ts'
import type { ExerciseId } from '../domain/types.ts'
import type { WorkoutSession } from '../domain/workouts.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'
import { describeSession } from '../modules/workout-session/sessionCard.ts'
import { currentPick, currentRow, dockAction, isPendingRow, pickAfterTick, pickOf, queueAround, samePick, startingPick } from '../modules/workout-session/sessionFocus.ts'
import type { FocusPick } from '../modules/workout-session/sessionFocus.ts'
import { restoredPick, rememberPick } from './focusPick.ts'
import { ExerciseEndCard } from './ExerciseEndCard.tsx'
import { ExerciseSheet } from './ExerciseSheet.tsx'
import { FinishScreen } from './FinishScreen.tsx'
import { FocusCurrentCard } from './FocusCurrentCard.tsx'
import { FocusBar } from './FocusBar.tsx'
import { JoinSheet } from './JoinSheet.tsx'
import { FocusQueue } from './FocusQueue.tsx'
import { confirmRemoval, removeSessionQuestion } from './removals.ts'
import { SessionDock } from './SessionDock.tsx'
import { SessionPicker } from './WorkoutSessionCard.tsx'
import { useEndedExercise } from './useEndedExercise.ts'
import { useJoin } from './useJoin.ts'
import { useSettings } from './settingsContext.ts'
import { joinedNotice } from './texts.ts'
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
  const card = describeSession(session, state.plans, light, progression.rir, knownNames(state.exercises))
  const { rows, tally } = card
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
  const { lifts: endedLifts, close: closeEnded } = useEndedExercise(session, card)
  const current = currentPick(rows, chosen)
  const row = currentRow(rows, current)
  const sheetRow = rows.find((r) => r.kind === 'exercise' && r.exercise.exerciseId === sheetFor)
  if (sheetFor !== null && sheetRow === undefined) setSheetFor(null)
  const sheetInSuperset = card.blocks.some((b) => b.progress.some((m) => m.exerciseId === sheetFor))
  const queue = queueAround(card, current)
  const action = dockAction(card, current)
  const joins = useJoin(session, card, current)
  const { now, view } = useRestView(rest)
  const resting = rest !== null && view !== null && action.kind !== 'finish'
  const sessionId = session.id
  const choose = (pick: FocusPick | null) => {
    setChosen(pick)
    rememberPick(sessionId, pick)
  }

  const pendingNow = isPendingRow(row)
  const [watched, setWatched] = useState({ pick: current, pending: pendingNow })
  if (watched.pending !== pendingNow || !samePick(watched.pick, current)) {
    setWatched({ pick: current, pending: pendingNow })
    if (watched.pending && !pendingNow && samePick(watched.pick, current)) choose(startingPick(rows.filter((r) => !samePick(pickOf(r), current))))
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
        joins.forget()
        choose(pickAfterTick(card, current))
        return
      case 'cardio':
        dispatch({ type: 'setSessionCardioDone', sessionId, done: true })
        joins.forget()
        choose(pickAfterTick(card, current))
        return
      case 'continue':
      case 'finish':
        return
    }
  }
  const carryOn = () => {
    const [first] = queue.upNext
    if (first) pickFromList(first.kind === 'superset' ? first.pick : pickOf(first))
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
        <ExerciseEndCard
          sessionId={sessionId}
          lifts={endedLifts}
          onNote={(exerciseId) => {
            setSheetOnNote(true)
            setSheetFor(exerciseId)
          }}
          onClose={closeEnded}
        />
        <FocusCurrentCard sessionId={sessionId} row={row} block={joins.block} resting={resting} onPick={(exerciseId) => pickFromList({ kind: 'exercise', exerciseId })} onOpenSheet={openSheet} onJoin={joins.show} />
        {joins.joined && (
          <p className="join-notice" role="status">
            <span>{joinedNotice(joins.joined.count)}</span>
            <button type="button" className="join-undo" onClick={joins.undo}>
              Anular
            </button>
          </p>
        )}
        <FocusQueue queue={queue} onPick={pickFromList} onOpenSheet={openSheet} />
        <SessionPicker session={session} title={title} picking={picking} onPicking={setPicking} />
      </div>
      {sheetRow?.kind === 'exercise' && <ExerciseSheet sessionId={sessionId} lift={sheetRow.exercise} inSuperset={sheetInSuperset} noteFirst={sheetOnNote} onClose={closeSheet} />}
      {joins.open && <JoinSheet withNames={joins.withNames} candidates={joins.candidates} onJoin={joins.join} onClose={joins.hide} />}
      <SessionDock action={action} rest={rest} now={now} view={view} onTick={tick} onContinue={carryOn} onFinish={() => setFinishing(true)} onNudge={onNudge} onSkip={onSkip} />
    </section>
  )
}
