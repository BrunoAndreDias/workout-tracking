import { useId, useState } from 'react'
import { rangeText } from '../domain/numbers.ts'
import { ROLE_LABEL, ROLE_REPS } from '../domain/splits.ts'
import { ROLES } from '../domain/workouts.ts'
import type { Role } from '../domain/workouts.ts'
import { restClock } from '../modules/rest-timer/restTimer.ts'
import { defaultRestLength, isRestChanged, REST_MAX, REST_MIN, REST_STEP } from '../modules/settings/settings.ts'
import { GearIcon } from './icons.tsx'
import { Panel } from './Panel.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { useSettings } from './settingsContext.ts'

function RestRow({ role }: { role: Role }) {
  const { state, dispatch } = useSettings()
  const readOnly = useReadOnly()
  const label = ROLE_LABEL[role]
  const seconds = state.rest[role]
  const step = (by: number) => dispatch({ type: 'setRestLength', role, seconds: seconds + by })
  return (
    <li className="settings-rest">
      <span className="result-main">
        <span className="result-name">{label}</span>
        {isRestChanged(state, role) ? (
          <span className="settings-changed">
            <span className="changed-tag">Alterado</span>
            <button type="button" className="link-btn" aria-label={`Repor o descanso de ${label}`} disabled={readOnly} onClick={() => dispatch({ type: 'resetRestLength', role })}>
              Repor {restClock(defaultRestLength(role))}
            </button>
          </span>
        ) : (
          <span className="result-sub">{rangeText(ROLE_REPS[role])} reps</span>
        )}
      </span>
      <span className="settings-stepper" role="group" aria-label={`Descanso de ${label}`}>
        <button type="button" className="icon-btn" aria-label={`Menos ${REST_STEP} segundos de ${label}`} disabled={readOnly || seconds <= REST_MIN} onClick={() => step(-REST_STEP)}>
          −
        </button>
        <output className="settings-length">{restClock(seconds)}</output>
        <button type="button" className="icon-btn" aria-label={`Mais ${REST_STEP} segundos de ${label}`} disabled={readOnly || seconds >= REST_MAX} onClick={() => step(REST_STEP)}>
          +
        </button>
      </span>
    </li>
  )
}

function SoundSwitch() {
  const { state, dispatch } = useSettings()
  const readOnly = useReadOnly()
  return (
    <label className="settings-sound">
      <span className="result-main">
        <span className="result-name">Som</span>
        <span className="result-sub">Três bips quando o descanso acaba</span>
      </span>
      <input type="checkbox" role="switch" className="switch" checked={state.sound} disabled={readOnly} onChange={(e) => dispatch({ type: 'setSound', sound: e.target.checked })} />
    </label>
  )
}

export function SettingsButton() {
  const [open, setOpen] = useState(false)
  const restId = useId()
  return (
    <>
      <button type="button" className="icon-btn settings-toggle" aria-label="Definições" title="Definições" onClick={() => setOpen(true)}>
        <GearIcon />
      </button>
      {open && (
        <Panel eyebrow="Treino" title="Definições" onClose={() => setOpen(false)} head={null} onEscape={null}>
          <div className="panel-body settings">
            <section aria-labelledby={restId}>
              <h3 id={restId} className="settings-title">Descanso entre séries</h3>
              <p className="hint-text">Começa quando marcas uma série feita. O tempo depende da função do exercício.</p>
              <ul className="settings-rests">
                {ROLES.map((role) => (
                  <RestRow key={role} role={role} />
                ))}
              </ul>
              <SoundSwitch />
            </section>
          </div>
        </Panel>
      )}
    </>
  )
}
