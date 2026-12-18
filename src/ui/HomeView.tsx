import { useId } from 'react'
import { isWorkoutSessionId, newId } from '../domain/ids.ts'
import type { IsoDate, WorkoutSessionId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import type { WorkoutDay } from '../domain/workouts.ts'
import { homeFigures } from '../modules/home/index.ts'
import type { NextOnHome } from '../modules/home/index.ts'
import { capitalised, formatLoad, formatLongDate, formatSetsDone, sessionTitle } from './format.ts'
import { ChevronIcon } from './icons.tsx'
import { RecentSessions } from './RecentSessions.tsx'
import { StartPicker } from './StartPicker.tsx'
import { WeekStrip } from './WeekStrip.tsx'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  today: IsoDate
  onOpenLog: (sessionId: WorkoutSessionId) => void
  onOpenDate: (date: IsoDate) => void
  onOpenPlan: () => void
}

function nextLine(next: NextOnHome, nameOf: (id: NextOnHome['exerciseId']) => string): string {
  const { target } = next
  if (!target) return `A seguir: ${nameOf(next.exerciseId)}`
  return `A seguir: ${nameOf(next.exerciseId)} · ${formatLoad(target.kg, target.reps)}`
}

export function HomeView({ today, onOpenLog, onOpenDate, onOpenPlan }: Props) {
  const { state, dispatch } = useWorkouts()
  const todayId = useId()
  const titleId = useId()
  const figures = homeFigures(state, today)
  const now = figures.today
  const plan = figures.activePlan
  const start = (day: WorkoutDay | null) => {
    const sessionId = newId(isWorkoutSessionId)
    dispatch({ type: 'startSession', sessionId, date: today, dayId: day?.id ?? null })
    onOpenLog(sessionId)
  }
  const todayLabel = <p id={todayId} className="muted">Hoje</p>
  return (
    <>
      <h2 className="home-date">{capitalised(formatLongDate(today))}</h2>
      {now.kind === 'inProgress' ? (
        <section className="card home-card" aria-labelledby={todayId}>
          {todayLabel}
          <h3 className="session-title">{sessionTitle(now.session, state.plans)}</h3>
          <p className="muted">{formatSetsDone(now.done, now.total)}</p>
          <progress className="home-progress" max={Math.max(now.total, 1)} value={now.done} aria-label="Séries feitas" />
          {now.next && <p>{nextLine(now.next, knownNames(state.exercises))}</p>}
          <button type="button" className="primary" onClick={() => onOpenLog(now.session.id)}>
            Continuar o treino
          </button>
        </section>
      ) : (
        <StartPicker key={today} date={today} today={today} className="card home-card" labelId={todayId} lead={todayLabel} titleId={titleId} level={3} onStart={start} />
      )}
      <WeekStrip week={figures.week} sessions={figures.sessionsThisWeek} today={today} plans={state.plans} onOpenDate={onOpenDate} />
      <RecentSessions date={today} />
      {plan && (
        <button type="button" className="card home-link home-plan" onClick={onOpenPlan}>
          <span className="home-plan-text">
            <span className="sr-only">Plano ativo: </span>
            <strong className="home-plan-name">{plan.plan.name}</strong>
            <span className="muted home-plan-block">{plan.week === null ? plan.block.name : `${plan.block.name} · semana ${plan.week} de ${plan.block.weeks}`}</span>
          </span>
          {plan.week !== null && <progress className="home-progress home-plan-progress" max={plan.block.weeks} value={plan.week} aria-hidden="true" />}
          <ChevronIcon left={false} />
        </button>
      )}
    </>
  )
}
