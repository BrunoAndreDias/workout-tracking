import { useEffect, useState } from 'react'
import { nextChangeAt, restView } from '../modules/rest-timer/restTimer.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'
import { REST_STEP } from '../modules/settings/settings.ts'

interface Props {
  rest: Rest | null
  name: string
  onNudge: (seconds: number) => void
  onSkip: () => void
}

function useRestClock(rest: Rest | null): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!rest) return
    let timer = 0
    const tick = () => {
      const at = Date.now()
      setNow(at)
      const next = nextChangeAt(rest, Math.max(at, rest.startedAt))
      if (next !== null) timer = window.setTimeout(tick, next - at)
    }
    tick()
    return () => clearTimeout(timer)
  }, [rest])
  return now
}

function ProgressFill({ fraction, msLeft }: { fraction: number; msLeft: number }) {
  const [from] = useState(fraction)
  const [duration] = useState(msLeft)
  return <div className="rest-progress-fill" style={{ '--rest-from': String(from), animationDuration: `${duration}ms` }} />
}

export function RestBar({ rest, name, onNudge, onSkip }: Props) {
  const now = Math.max(useRestClock(rest), rest?.startedAt ?? 0)
  const shown = rest && restView(rest, now)
  const view = shown?.phase === 'gone' ? null : shown
  const counting = view?.phase === 'counting'
  const look = view === null ? 'rest-bar rest-idle' : counting ? 'rest-bar' : 'rest-bar rest-ended'
  return (
    <section className={look} aria-label="Descanso">
      <p className="rest-text" aria-live="polite">
        {view && (
          <>
            <span className="rest-name">
              {counting && <span className="sr-only">Descanso · </span>}
              {name}
            </span>
            <span className="rest-time" aria-hidden={counting}>
              {view.label}
            </span>
          </>
        )}
      </p>
      {view && (
        <>
          <div className="rest-progress" aria-hidden="true">
            {rest && counting ? <ProgressFill key={`${rest.endsAt}/${rest.total}`} fraction={view.fraction} msLeft={rest.endsAt - now} /> : <div className="rest-progress-fill rest-progress-empty" />}
          </div>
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
            <button type="button" className="rest-btn" onClick={onSkip}>
              Saltar
            </button>
          </div>
        </>
      )}
    </section>
  )
}
