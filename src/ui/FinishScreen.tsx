import { decimalText, kgText } from '../domain/numbers.ts'
import type { WorkoutSession } from '../domain/workouts.ts'
import { knownNames, loggedCounts } from '../domain/workouts.ts'
import { describeSession } from '../modules/workout-session/sessionCard.ts'
import { wentUp } from '../modules/workout-session/sessionFocus.ts'
import type { WentUp } from '../modules/workout-session/sessionFocus.ts'
import { formatLoad } from './format.ts'
import { ChevronIcon } from './icons.tsx'
import { RatingScale } from './RatingScale.tsx'
import { CardioAndMuscles, SessionAfterAndNote } from './WorkoutSessionCard.tsx'
import { FEEL_QUESTION, plural } from './texts.ts'
import { useSettings } from './settingsContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  session: WorkoutSession
  title: string
  onBack: () => void
  onConclude: () => void
}

function valueOf({ kg, reps, gain }: WentUp): string {
  if (kg === null) return `${reps} reps`
  return gain.unit === 'kg' ? kgText(kg) : formatLoad(kg, reps)
}

function Gain({ gain }: { gain: WentUp['gain'] }) {
  return (
    <span className="finish-gain">
      +{decimalText(gain.by)}
      <span className="sr-only"> {gain.unit === 'kg' ? 'kg' : gain.by === 1 ? 'rep' : 'reps'}</span>
    </span>
  )
}

export function FinishScreen({ session, title, onBack, onConclude }: Props) {
  const { state, dispatch } = useWorkouts()
  const { state: { progression } } = useSettings()
  const nameOf = knownNames(state.exercises)
  const { tally } = describeSession(session, state.plans, () => false, progression.rir, nameOf)
  const up = wentUp(state.sessions, session, nameOf)
  const sessionId = session.id
  const { exercises } = loggedCounts(session)
  const finished = tally.done === tally.total
  return (
    <section className="finish" aria-label={finished ? `${title} feito` : title}>
      <div className="finish-body">
        <button type="button" className="icon-btn focus-back" aria-label="Voltar" onClick={onBack}>
          <ChevronIcon left />
        </button>
        <h2 className="finish-title">{finished ? `${title} feito` : title}</h2>
        <dl className="finish-figures">
          <div className="tile">
            <dt>séries</dt>
            <dd>
              <strong>{tally.done}/{tally.total}</strong>
            </dd>
          </div>
          <div className="tile">
            <dt>{exercises === 1 ? 'exercício' : 'exercícios'}</dt>
            <dd>
              <strong>{exercises}</strong>
            </dd>
          </div>
          <div className="tile">
            <dt>{up.length === 1 ? 'subiu' : 'subiram'}</dt>
            <dd>
              <strong>{up.length}</strong>
            </dd>
          </div>
        </dl>
        {up.length > 0 && (
          <ul className="card finish-up" aria-label={plural(up.length, 'exercício que subiu', 'exercícios que subiram')}>
            {up.map((one) => (
              <li key={one.exerciseId} className="finish-up-row">
                <span className="finish-up-name">{one.name}</span>
                <strong>{valueOf(one)}</strong>
                <Gain gain={one.gain} />
              </li>
            ))}
          </ul>
        )}
        <CardioAndMuscles cardioMinutes={tally.cardioMinutes} muscles={tally.muscles} />
        <div className="rating-row" role="group" aria-label={FEEL_QUESTION}>
          <span className="rating-label">{FEEL_QUESTION}</span>
          <RatingScale label={FEEL_QUESTION} value={session.feel} onPick={(feel) => dispatch({ type: 'setSessionFeel', sessionId, feel })} />
        </div>
        <SessionAfterAndNote session={session} />
      </div>
      <div className="focus-dock">
        <button type="button" className="primary dock-finish" onClick={onConclude}>
          Concluir
        </button>
      </div>
    </section>
  )
}
