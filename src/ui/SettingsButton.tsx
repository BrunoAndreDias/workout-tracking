import { useId, useState } from 'react'
import { rangeText } from '../domain/numbers.ts'
import { ROLE_LABEL, ROLE_REPS } from '../domain/splits.ts'
import { ROLES } from '../domain/workouts.ts'
import type { Role } from '../domain/workouts.ts'
import { restClock } from '../modules/rest-timer/restTimer.ts'
import { defaultRestLength, isRestChanged, isSectionChanged, offersResetAll, REST_MAX, REST_MIN, REST_STEP, SETTINGS_SECTIONS } from '../modules/settings/settings.ts'
import { BackupSection } from './BackupSection.tsx'
import { GearIcon } from './icons.tsx'
import { Panel } from './Panel.tsx'
import { ProgressionSection } from './ProgressionSection.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { resetAllQuestion, resetSectionQuestion } from './resets.ts'
import { useSettings } from './settingsContext.ts'
import { ThemeChoice } from './ThemeChoice.tsx'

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

function AutomaticRestSwitch() {
  const { state, dispatch } = useSettings()
  const readOnly = useReadOnly()
  return (
    <label className="settings-sound">
      <span className="result-main">
        <span className="result-name">Descanso automático</span>
        <span className="result-sub">{state.automaticRest ? 'Começa quando marcas uma série feita' : 'Desligado: nenhuma barra de descanso'}</span>
      </span>
      <input type="checkbox" role="switch" className="switch" checked={state.automaticRest} disabled={readOnly} onChange={(e) => dispatch({ type: 'setAutomaticRest', on: e.target.checked })} />
    </label>
  )
}

function RestSection() {
  const { state, dispatch } = useSettings()
  const readOnly = useReadOnly()
  const restId = useId()
  const reset = () => {
    if (window.confirm(resetSectionQuestion('rest'))) dispatch({ type: 'resetSection', section: 'rest' })
  }
  return (
    <section aria-labelledby={restId}>
      <div className="settings-head">
        <h3 id={restId} className="settings-title">Descanso entre séries</h3>
        {isSectionChanged(state, 'rest') && (
          <button type="button" className="link-btn" aria-label="Repor o descanso entre séries" disabled={readOnly} onClick={reset}>
            Repor
          </button>
        )}
      </div>
      <AutomaticRestSwitch />
      {state.automaticRest && (
        <>
          <p className="hint-text">O tempo depende da função do exercício.</p>
          <ul className="settings-rests">
            {ROLES.map((role) => (
              <RestRow key={role} role={role} />
            ))}
          </ul>
          <SoundSwitch />
        </>
      )}
    </section>
  )
}

function ResetAll({ onReset }: { onReset: () => void }) {
  const { state, dispatch } = useSettings()
  const readOnly = useReadOnly()
  if (!offersResetAll(state, SETTINGS_SECTIONS)) return null
  return (
    <button
      type="button"
      className="link-btn settings-reset-all"
      disabled={readOnly}
      onClick={() => {
        if (window.confirm(resetAllQuestion)) {
          onReset()
          dispatch({ type: 'resetAll' })
        }
      }}
    >
      Repor tudo
    </button>
  )
}

export function SettingsButton() {
  const [open, setOpen] = useState(false)
  const [resets, setResets] = useState(0)
  return (
    <>
      <button type="button" className="icon-btn settings-toggle" aria-label="Definições" title="Definições" onClick={() => setOpen(true)}>
        <GearIcon />
      </button>
      {open && (
        <Panel eyebrow="Treino" title="Definições" onClose={() => setOpen(false)} head={null} onEscape={null}>
          <div className="panel-body settings">
            <RestSection />
            <ProgressionSection resets={resets} onReset={() => setResets(resets + 1)} />
            <ThemeChoice />
            <BackupSection />
            <ResetAll onReset={() => setResets(resets + 1)} />
          </div>
        </Panel>
      )}
    </>
  )
}
