import { useEffect, useState } from 'react'
import { restView } from '../modules/rest-timer/restTimer.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'
import { REST_STEP } from '../modules/settings/settings.ts'

interface Props {
  rest: Rest | null
  name: string
  onNudge: (seconds: number) => void
  onSkip: () => void
}

function useFrameClock(running: boolean): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!running) return
    let frame = 0
    const tick = () => {
      setNow(Date.now())
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [running])
  return now
}

export function RestBar({ rest, name, onNudge, onSkip }: Props) {
  const now = useFrameClock(rest !== null)
  const shown = rest && restView(rest, Math.max(now, rest.startedAt))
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
            <div className="rest-progress-fill" style={{ transform: `scaleX(${view.fraction})` }} />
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
