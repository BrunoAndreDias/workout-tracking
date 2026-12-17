import { useId } from 'react'
import { isWorkoutSessionId, newId } from '../domain/ids.ts'
import { decimalText } from '../domain/numbers.ts'
import type { IsoDate, WorkoutSessionId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import type { WorkoutDay } from '../domain/workouts.ts'
import { homeFigures } from '../modules/home/index.ts'
import type { NextOnHome } from '../modules/home/index.ts'
import { formatSetsDone, sessionTitle } from './format.ts'
import { ChevronIcon } from './icons.tsx'
import { StartPicker } from './StartPicker.tsx'
import { plural } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  today: IsoDate
  onOpenLog: (sessionId: WorkoutSessionId) => void
  onOpenPlan: () => void
}

function nextLine(next: NextOnHome, nameOf: (id: NextOnHome['exerciseId']) => string): string {
  const { target } = next
  if (!target) return `A seguir: ${nameOf(next.exerciseId)}`
  const load = target.kg === null ? `${target.reps} reps` : `${decimalText(target.kg)} kg × ${target.reps}`
  return `A seguir: ${nameOf(next.exerciseId)} · ${load}`
}

export function HomeView({ today, onOpenLog, onOpenPlan }: Props) {
  const { state, dispatch } = useWorkouts()
  const todayId = useId()
  const titleId = useId()
  const figures = homeFigures(state, today)
  const now = figures.today
  const start = (day: WorkoutDay | null) => {
    const sessionId = newId(isWorkoutSessionId)
    dispatch({ type: 'startSession', sessionId, date: today, dayId: day?.id ?? null })
    onOpenLog(sessionId)
  }
  return (
    <>
      <h2 className="workout-plan-title">Olá</h2>
      <section className="card home-card" aria-labelledby={todayId}>
        <p id={todayId} className="muted">Hoje</p>
        {now.kind === 'inProgress' ? (
          <>
            <h3 className="session-title">{sessionTitle(now.session, state.plans)}</h3>
            <p className="muted">{formatSetsDone(now.done, now.total)}</p>
            <progress className="home-progress" max={Math.max(now.total, 1)} value={now.done} aria-label="Séries feitas" />
            {now.next && <p>{nextLine(now.next, knownNames(state.exercises))}</p>}
            <button type="button" className="primary" onClick={() => onOpenLog(now.session.id)}>
              Continuar o treino
            </button>
          </>
        ) : (
          <StartPicker key={today} date={today} titleId={titleId} level={3} onStart={start} />
        )}
      </section>
      <dl className="home-tiles">
        <div className="tile">
          <dt>Esta semana</dt>
          <dd>
            <strong>{plural(figures.sessionsThisWeek, 'treino', 'treinos')}</strong>
          </dd>
        </div>
      </dl>
      {figures.activePlan && (
        <button type="button" className="card home-link" onClick={onOpenPlan}>
          <span>
            <span className="muted">Plano ativo</span>
            <strong>{figures.activePlan.name}</strong>
          </span>
          <ChevronIcon left={false} />
        </button>
      )}
    </>
  )
}
