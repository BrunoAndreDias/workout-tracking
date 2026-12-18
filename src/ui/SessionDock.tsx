import { restView } from '../modules/rest-timer/restTimer.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'
import { REST_STEP } from '../modules/settings/settings.ts'
import type { NextSet } from '../modules/workout-session/sessionFocus.ts'
import { formatLoad } from './format.ts'
import { CheckIcon } from './icons.tsx'
import { ProgressFill } from './RestBar.tsx'
import { useRestClock } from './useRestClock.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { FINISH_WORKOUT } from './texts.ts'

interface Props {
  next: NextSet | null
  rest: Rest | null
  onTick: () => void
  onFinish: () => void
  onNudge: (seconds: number) => void
  onSkip: () => void
}

const NO_REPS = 'faltam as repetições'

const loadOf = (next: NextSet): string => (next.reps === null ? NO_REPS : formatLoad(next.kg, next.reps))

export function SessionDock({ next, rest, onTick, onFinish, onNudge, onSkip }: Props) {
  const readOnly = useReadOnly()
  const now = Math.max(useRestClock(rest), rest?.startedAt ?? 0)
  const shown = rest && restView(rest, now)
  const view = shown?.phase === 'gone' ? null : shown
  if (rest && view) {
    const counting = view.phase === 'counting'
    return (
      <div className="focus-dock">
        <section className={counting ? 'rest-dock' : 'rest-dock rest-ended'} aria-label="Descanso">
          <div className="rest-dock-main">
            <p className="rest-dock-text" aria-live="polite">
              <span className="rest-dock-label">Descanso</span>
              <span className="rest-time" aria-hidden={counting}>
                {view.label}
              </span>
            </p>
            <div className="rest-actions">
              {counting && (
                <>
                  <button type="button" className="rest-btn" aria-label={`Menos ${REST_STEP} segundos`} onClick={() => onNudge(-REST_STEP)}>
                    −{REST_STEP}
                  </button>
                  <button type="button" className="rest-btn" aria-label={`Mais ${REST_STEP} segundos`} onClick={() => onNudge(REST_STEP)}>
                    +{REST_STEP}
                  </button>
                </>
              )}
              <button type="button" className="rest-btn rest-skip" onClick={onSkip}>
                Saltar
              </button>
            </div>
          </div>
          <div className="dock-progress" aria-hidden="true">
            {counting ? <ProgressFill key={`${rest.endsAt}/${rest.total}`} fraction={view.fraction} msLeft={rest.endsAt - now} /> : <div className="rest-progress-fill rest-progress-empty" />}
          </div>
          {next && (
            <p className="rest-next">
              A seguir: <strong>{next.name}</strong> · série {next.setNumber} · {loadOf(next)}
            </p>
          )}
        </section>
      </div>
    )
  }
  if (next === null) {
    return (
      <div className="focus-dock">
        <button type="button" className="primary dock-finish" onClick={onFinish}>
          {FINISH_WORKOUT}
        </button>
      </div>
    )
  }
  return (
    <div className="focus-dock">
      <button type="button" className="primary dock-next" disabled={readOnly || !next.canTick} onClick={onTick}>
        <span className="dock-next-text">
          <span className="dock-next-title">Série {next.setNumber} feita</span>
          <span className="dock-next-line">
            {next.name} · {loadOf(next)}
          </span>
        </span>
        <CheckIcon inline={false} />
      </button>
    </div>
  )
}
