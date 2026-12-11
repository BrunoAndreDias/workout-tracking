import { useEffect, useState } from 'react'
import { restView } from '../modules/rest-timer/restTimer.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'

const NUDGE_SECONDS = 15

interface Props {
  rest: Rest | null
  name: string
  onNudge: (seconds: number) => void
  onSkip: () => void
  onGone: () => void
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

export function RestBar({ rest, name, onNudge, onSkip, onGone }: Props) {
  const now = useFrameClock(rest !== null)
  const view = rest && restView(rest, Math.max(now, rest.startedAt))
  const gone = view?.phase === 'gone'
  useEffect(() => {
    if (gone) onGone()
  }, [gone, onGone])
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
                <button type="button" className="rest-btn" aria-label="Menos 15 segundos" onClick={() => onNudge(-NUDGE_SECONDS)}>
                  −15
                </button>
                <button type="button" className="rest-btn" aria-label="Mais 15 segundos" onClick={() => onNudge(NUDGE_SECONDS)}>
                  +15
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
