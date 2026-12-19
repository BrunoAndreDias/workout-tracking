import { useState } from 'react'
import type { ExerciseId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import type { WorkoutSession } from '../domain/workouts.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'
import { describeSession, foldsAfter, foldsAtStart } from '../modules/workout-session/sessionCard.ts'
import type { CardFolds, FoldEvent } from '../modules/workout-session/sessionCard.ts'
import { nextSet } from '../modules/workout-session/sessionFocus.ts'
import { FinishScreen } from './FinishScreen.tsx'
import { FocusBar } from './FocusBar.tsx'
import { confirmRemoval, removeSessionQuestion } from './removals.ts'
import { SessionDock } from './SessionDock.tsx'
import { SessionAdd, SessionLifts, SetsTally } from './WorkoutSessionCard.tsx'
import { useSettings } from './settingsContext.ts'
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
  const nameOf = knownNames(state.exercises)
  const { rows, tally } = describeSession(session, state.plans, light, progression.rir, nameOf)
  const [folds, setFolds] = useState<CardFolds>(() => foldsAtStart(rows))
  const [lastTicked, setLastTicked] = useState<ExerciseId | null>(null)
  const [picking, setPicking] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const next = nextSet(session, lastTicked, nameOf)
  const sessionId = session.id

  const onFold = (event: FoldEvent) => {
    setFolds((current) => foldsAfter(current, rows, event))
    if (event.type === 'tick') setLastTicked(event.exerciseId)
  }
  const tickNext = () => {
    if (next === null) return
    const index = next.setNumber - 1
    onFold({ type: 'tick', exerciseId: next.exerciseId, index })
    dispatch({ type: 'setSetDone', sessionId, exerciseId: next.exerciseId, index, done: true })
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
        <SessionLifts sessionId={sessionId} rows={rows} folds={folds} onFold={onFold} />
        <div className="session-foot">
          {tally.total > 0 && <SetsTally done={tally.done} total={tally.total} />}
          <SessionAdd session={session} title={title} picking={picking} onPicking={setPicking} />
        </div>
      </div>
      <SessionDock next={next} rest={rest} onTick={tickNext} onFinish={() => setFinishing(true)} onNudge={onNudge} onSkip={onSkip} />
    </section>
  )
}
