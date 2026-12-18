import { useId, useState } from 'react'
import { kgText, MAX_TYPED, rangeText, ratioText, roundKg } from '../domain/numbers.ts'
import { bandsProblem, MAX_BANDS, nivelOf, NIVEIS, RIR_SETTING_MAX, STEP_MAX, STEP_MIN } from '../domain/progression.ts'
import type { LoadBand, NivelId } from '../domain/progression.ts'
import { ROLE_LABEL } from '../domain/splits.ts'
import { ROLES } from '../domain/workouts.ts'
import type { RirRange, Role } from '../domain/workouts.ts'
import { activePlanLoads, isSectionChanged, loadExamples } from '../modules/settings/settings.ts'
import type { LoadExample } from '../modules/settings/settings.ts'
import { CountField } from './CountField.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { resetSectionQuestion } from './resets.ts'
import { useSettings } from './settingsContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

const NEW_BAND_GAP = 25

function BandRow({ index }: { index: number }) {
  const { state, dispatch } = useSettings()
  const readOnly = useReadOnly()
  const { bands } = state.progression
  const band = bands[index]
  if (band === undefined) return null
  const edit = (change: Partial<LoadBand>) => {
    const next = bands.map((b, i) => (i === index ? { ...b, ...change } : b))
    if (bandsProblem(next) === null) dispatch({ type: 'setLoadBands', bands: next })
  }
  const first = index === 0
  const previous = bands[index - 1]?.from ?? 0
  const label = first ? 'primeira faixa' : `faixa ${index + 1}`
  return (
    <li className="progression-row progression-band">
      <span className="result-main">
        <span className="result-name">A partir de</span>
      </span>
      {first ? (
        <output className="settings-length progression-from">0</output>
      ) : (
        <CountField required label={`Início da ${label} em kg`} decimal min={roundKg(previous + 0.01)} max={MAX_TYPED} placeholder={null} value={band.from} onCommit={(from) => edit({ from })} />
      )}
      <span className="result-sub">kg → +</span>
      <CountField required label={`Passo da ${label} em kg`} decimal min={STEP_MIN} max={STEP_MAX} placeholder={null} value={band.step} onCommit={(step) => edit({ step })} />
      <span className="result-sub">kg</span>
      {first && (
        <span className="link-btn progression-spacer" aria-hidden="true">
          Remover
        </span>
      )}
      {!first && (
        <button type="button" className="link-btn" aria-label={`Remover a ${label}`} disabled={readOnly} onClick={() => dispatch({ type: 'setLoadBands', bands: bands.filter((_, i) => i !== index) })}>
          Remover
        </button>
      )}
    </li>
  )
}

function exampleText({ load, next, percent, afterThree }: LoadExample): string {
  if (next === null || percent === null) return `${kgText(load)}: sem passo seguinte`
  const later = afterThree === null ? '' : `, depois de 3 subidas ${kgText(afterThree)}`
  return `${kgText(load)} → ${kgText(next)} (+${ratioText(percent)}%)${later}`
}

function Examples() {
  const { state: settings } = useSettings()
  const { state } = useWorkouts()
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  const loads = activePlanLoads(plan, state.sessions)
  const rows = loadExamples(loads, settings.progression.bands)
  return (
    <ul className="settings-rests progression-examples" aria-label="Exemplos de subida de carga">
      {rows.map((row) => (
        <li key={row.load} className="progression-row progression-example">
          <span className="result-main">
            <span className="result-sub">{exampleText(row)}</span>
          </span>
          {row.outsideRange && (
            <span className="progression-warning" role="img" aria-label="Fora dos 2 a 10% de aumento">
              ⚠
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

function LoadSteps() {
  const { state, dispatch } = useSettings()
  const readOnly = useReadOnly()
  const { bands } = state.progression
  const last = bands[bands.length - 1]
  const added = last === undefined ? bands : [...bands, { from: roundKg(last.from + NEW_BAND_GAP), step: last.step }]
  return (
    <>
      <h4 className="settings-subtitle">Passo de carga</h4>
      <p className="hint-text">Quanto a carga sobe ou desce de cada vez, conforme o peso em que estás.</p>
      <ul className="settings-rests">
        {bands.map((_, i) => (
          <BandRow key={i} index={i} />
        ))}
      </ul>
      <button type="button" className="secondary" disabled={readOnly || bands.length >= MAX_BANDS || bandsProblem(added) !== null} onClick={() => dispatch({ type: 'setLoadBands', bands: added })}>
        Adicionar faixa
      </button>
      <Examples />
    </>
  )
}

function RirRow({ role, onSet }: { role: Role; onSet: (role: Role, range: RirRange) => void }) {
  const { state } = useSettings()
  const readOnly = useReadOnly()
  const label = ROLE_LABEL[role]
  const { min, max } = state.progression.rir[role]
  const set = (next: RirRange) => onSet(role, next)
  return (
    <li className="progression-row">
      <span className="result-main">
        <span className="result-name">{label}</span>
      </span>
      <span className="settings-stepper" role="group" aria-label={`RIR mínimo de ${label}`}>
        <button type="button" className="icon-btn" aria-label={`Menos RIR mínimo de ${label}`} disabled={readOnly || min <= 0} onClick={() => set({ min: min - 1, max })}>
          −
        </button>
        <output className="settings-length">{min}</output>
        <button type="button" className="icon-btn" aria-label={`Mais RIR mínimo de ${label}`} disabled={readOnly || min >= max} onClick={() => set({ min: min + 1, max })}>
          +
        </button>
      </span>
      <span className="settings-stepper" role="group" aria-label={`RIR máximo de ${label}`}>
        <button type="button" className="icon-btn" aria-label={`Menos RIR máximo de ${label}`} disabled={readOnly || max <= min} onClick={() => set({ min, max: max - 1 })}>
          −
        </button>
        <output className="settings-length">{max}</output>
        <button type="button" className="icon-btn" aria-label={`Mais RIR máximo de ${label}`} disabled={readOnly || max >= RIR_SETTING_MAX} onClick={() => set({ min, max: max + 1 })}>
          +
        </button>
      </span>
    </li>
  )
}

type Choice = NivelId | 'custom'

const WHO: Readonly<Record<Choice, string>> = {
  beginner: 'Para quem ainda está a aprender a técnica ou treina há pouco tempo. Pára mais longe da falha nos exercícios principais.',
  intermediate: 'Para quem já treina com regularidade e conhece bem os exercícios. São os valores habituais do Treino.',
  advanced: 'Para quem treina há anos e conhece bem o seu limite. Treina mais perto da falha.',
  custom: 'Escolhe tu o RIR de cada função.',
}

const CHOICES: readonly { readonly id: Choice; readonly label: string }[] = [...NIVEIS.map(({ id, label }) => ({ id, label })), { id: 'custom', label: 'Personalizado' }]

function Nivel() {
  const { state, dispatch } = useSettings()
  const readOnly = useReadOnly()
  const nivelId = useId()
  const { rir } = state.progression
  const [customFrom, setCustomFrom] = useState<string | null>(null)
  const level = nivelOf(rir)
  const shown: Choice = level === null || customFrom === JSON.stringify(rir) ? 'custom' : level
  const preset = NIVEIS.find((n) => n.id === shown)
  const pick = (choice: Choice) => {
    if (choice === 'custom') setCustomFrom(JSON.stringify(rir))
    else {
      setCustomFrom(null)
      dispatch({ type: 'setNivel', nivel: choice })
    }
  }
  const edit = (role: Role, range: RirRange) => {
    setCustomFrom(JSON.stringify({ ...rir, [role]: range }))
    dispatch({ type: 'setRirTarget', role, ...range })
  }
  return (
    <>
      <h4 id={nivelId} className="settings-subtitle">Nível</h4>
      <p className="hint-text">Define quão perto da falha treinas em cada função. RIR é o número de repetições que ainda conseguias fazer no fim da série.</p>
      <div role="radiogroup" aria-labelledby={nivelId} className="segmented progression-nivel">
        {CHOICES.map(({ id, label }) => (
          <label key={id} className="segment">
            <input type="radio" name="nivel" value={id} checked={shown === id} disabled={readOnly} onChange={() => pick(id)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
      <p className="hint-text progression-nivel-who">{WHO[shown]}</p>
      {preset && (
        <ul className="settings-rests progression-nivel-rirs" aria-label="RIR de cada função neste Nível">
          {ROLES.map((role) => (
            <li key={role} className="progression-row">
              <span className="result-main">
                <span className="result-name">{ROLE_LABEL[role]}</span>
              </span>
              <span className="progression-rir-value">RIR {rangeText(preset.rir[role])}</span>
            </li>
          ))}
        </ul>
      )}
      {shown === 'custom' && <p className="hint-text">Para cada função, o RIR mínimo à esquerda e o máximo à direita, de 0 a 3.</p>}
      {shown === 'custom' && (
        <ul className="settings-rests" aria-label="RIR de cada função">
          {ROLES.map((role) => (
            <RirRow key={role} role={role} onSet={edit} />
          ))}
        </ul>
      )}
      <p className="hint-text progression-nivel-hint">O novo Nível vale a partir do próximo treino. Em cada exercício pode aparecer «Novo alvo», e as repetições mudam conforme a diferença no limite inferior do alvo.</p>
    </>
  )
}

export function ProgressionSection({ resets, onReset }: { resets: number; onReset: () => void }) {
  const { state, dispatch } = useSettings()
  const readOnly = useReadOnly()
  const headingId = useId()
  const reset = () => {
    if (!window.confirm(resetSectionQuestion('progression'))) return
    onReset()
    dispatch({ type: 'resetSection', section: 'progression' })
  }
  return (
    <section aria-labelledby={headingId}>
      <div className="settings-head">
        <h3 id={headingId} className="settings-title">Progressão</h3>
        {isSectionChanged(state, 'progression') && (
          <button type="button" className="link-btn" aria-label="Repor a progressão" disabled={readOnly} onClick={reset}>
            Repor
          </button>
        )}
      </div>
      <LoadSteps />
      <Nivel key={resets} />
    </section>
  )
}
