import type { Rest } from '../modules/rest-timer/restTimer.ts'
import { REST_STEP } from '../modules/settings/settings.ts'
import type { DockAction } from '../modules/workout-session/sessionFocus.ts'
import { CheckIcon, ChevronIcon } from './icons.tsx'
import { ProgressFill } from './RestBar.tsx'
import type { useRestView } from './useRestClock.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { FINISH_WORKOUT } from './texts.ts'

interface Props {
  action: DockAction
  rest: Rest | null
  now: number
  view: ReturnType<typeof useRestView>['view']
  onTick: () => void
  onContinue: () => void
  onFinish: () => void
  onNudge: (seconds: number) => void
  onSkip: () => void
}

const tickTitle = (action: TickAction): string => (action.kind === 'cardio' ? 'Cardio feito' : action.round ? 'Feito' : `Série ${action.setNumber} feita`)

type TickAction = Extract<DockAction, { kind: 'set' | 'cardio' }>

function TickText({ action }: { action: TickAction }) {
  const then = action.kind === 'set' ? action.round?.then : null
  return (
    <span className="dock-next-text">
      <span className="dock-next-title">{tickTitle(action)}</span>
      {then && <span className="dock-next-sub">segue {then}, sem descanso</span>}
    </span>
  )
}

export function SessionDock({ action, rest, now, view, onTick, onContinue, onFinish, onNudge, onSkip }: Props) {
  const readOnly = useReadOnly()
  if (rest && view && action.kind !== 'finish') {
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
        </section>
      </div>
    )
  }
  switch (action.kind) {
    case 'finish':
      return (
        <div className="focus-dock">
          <button type="button" className="primary dock-finish" onClick={onFinish}>
            {FINISH_WORKOUT}
          </button>
        </div>
      )
    case 'continue':
      return (
        <div className="focus-dock">
          <button type="button" className="primary dock-next" onClick={onContinue}>
            <span className="dock-next-title">Continuar o treino</span>
            <ChevronIcon left={false} />
          </button>
        </div>
      )
    case 'set':
    case 'cardio':
      return (
        <div className="focus-dock">
          <button type="button" className="primary dock-next" disabled={readOnly || !action.canTick} onClick={onTick}>
            <TickText action={action} />
            <CheckIcon inline={false} />
          </button>
        </div>
      )
  }
}
