import { knownNames } from '../domain/workouts.ts'
import type { WorkoutPlan, WorkoutSession } from '../domain/workouts.ts'
import { describeSession } from '../modules/workout-session/sessionCard.ts'
import { formatEndFeel, formatSetsDone } from './format.ts'
import { useSettings } from './settingsContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  session: WorkoutSession
  plans: readonly WorkoutPlan[]
  title: string
  onOpen: () => void
}

export function SessionSummaryCard({ session, plans, title, onOpen }: Props) {
  const { state: { exercises } } = useWorkouts()
  const { state: { progression } } = useSettings()
  const { tally: { done, total, cardioMinutes } } = describeSession(session, plans, () => false, progression.rir, knownNames(exercises))
  const feel = formatEndFeel(session)
  const pending = done < total
  return (
    <section id={`session-${session.id}`} className="card session session-summary" aria-label={title}>
      <h2 className="session-title">{title}</h2>
      {total > 0 && <p className="sets-done">{formatSetsDone(done, total)}</p>}
      {cardioMinutes > 0 && <p className="sets-done session-cardio">Cardio feito: {cardioMinutes} min</p>}
      {feel && <p className="muted">{feel}</p>}
      <button type="button" className={pending ? 'primary' : 'secondary'} onClick={onOpen}>
        {pending ? 'Continuar o treino' : 'Abrir'}
      </button>
    </section>
  )
}
