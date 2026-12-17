import { useId, useState } from 'react'
import type { Dispatch } from 'react'
import { isWorkoutBlockId, isWorkoutPlanId, newId } from '../domain/ids.ts'
import { defaultPlanName } from '../domain/names.ts'
import { SPLITS } from '../domain/splits.ts'
import type { PlanLayout } from '../domain/splits.ts'
import { SPLIT_IDS } from '../domain/workouts.ts'
import type { IsoDate } from '../domain/types.ts'
import type { Split } from '../domain/workouts.ts'
import type { WorkoutAction } from '../modules/page-data/pageData.ts'
import { splitDayNames } from './format.ts'
import { useReadOnly } from './readOnlyContext.ts'

const LAYOUTS: readonly { id: PlanLayout; label: string; sub: string }[] = [
  { id: 'varied', label: 'Dias diferentes', sub: 'O B treina os mesmos músculos com outros exercícios' },
  { id: 'repeated', label: 'Dias iguais', sub: 'O B repete os exercícios do A' },
]

export function NewPlan({ count, today, onCreate, onCancel }: { count: number; today: IsoDate; onCreate: Dispatch<WorkoutAction>; onCancel: (() => void) | null }) {
  const titleId = useId()
  const defaultName = defaultPlanName(count)
  const [name, setName] = useState(defaultName)
  const [split, setSplit] = useState<Split>('ulf')
  const [layout, setLayout] = useState<PlanLayout>('varied')
  const readOnly = useReadOnly()
  const create = () => onCreate({ type: 'createPlan', planId: newId(isWorkoutPlanId), blockId: newId(isWorkoutBlockId), name: name.trim() || defaultName, split, layout, today })
  return (
    <form
      className="card new-plan"
      aria-labelledby={titleId}
      onSubmit={(e) => {
        e.preventDefault()
        create()
      }}
    >
      <h2 id={titleId} className="session-title">
        Novo plano de treino
      </h2>
      <label className="field">
        <span className="field-label">Nome</span>
        <input className="field-input" disabled={readOnly} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="split-tiles" role="group" aria-label="Divisão">
        {SPLIT_IDS.map((s) => (
          <button key={s} type="button" className="tile split-tile" aria-pressed={split === s} disabled={readOnly} onClick={() => setSplit(s)}>
            <span className="split-tile-label">{SPLITS[s].label}</span>
            <span className="tile-sub">{splitDayNames(s)}</span>
          </button>
        ))}
      </div>
      {split === 'ul' && (
        <div className="split-tiles" role="group" aria-label="Dias A e B">
          {LAYOUTS.map((l) => (
            <button key={l.id} type="button" className="tile layout-tile" aria-pressed={layout === l.id} disabled={readOnly} onClick={() => setLayout(l.id)}>
              <span className="split-tile-label">{l.label}</span>
              <span className="tile-sub">{l.sub}</span>
            </button>
          ))}
        </div>
      )}
      <p className="muted workout-empty">Cada dia vem com exercícios, séries e repetições. Troca o que quiseres depois.</p>
      <div className="day-start">
        <button type="submit" className="primary" disabled={readOnly}>
          Criar plano
        </button>
        {onCancel && (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}
