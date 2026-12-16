import { DEFAULT_LIGHT_EVERY, LIGHT_RIR_EXTRA } from '../domain/splits.ts'
import { MAX_BLOCK_WEEKS } from '../domain/workouts.ts'
import type { WorkoutBlock } from '../domain/workouts.ts'
import { lightWeeksOf } from '../modules/block-state/index.ts'
import { CountField } from './CountField.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { plural } from './texts.ts'

type Rhythm = 'off' | 'every' | 'all'

const RHYTHMS: readonly { readonly id: Rhythm; readonly label: string }[] = [
  { id: 'off', label: 'Nenhuma' },
  { id: 'every', label: 'De tantas em tantas semanas' },
  { id: 'all', label: 'Todas as semanas' },
]

const isRhythm = (v: string): v is Rhythm => RHYTHMS.some((r) => r.id === v)

const rhythmOf = (lightEvery: number | null): Rhythm => (lightEvery === null ? 'off' : lightEvery === 1 ? 'all' : 'every')

const WHAT_IT_DOES = `mais ${LIGHT_RIR_EXTRA} RIR e dois terços das séries, para descarregar`

function listed(weeks: readonly number[]): string {
  const last = weeks.at(-1)
  return weeks.length > 1 ? `${weeks.slice(0, -1).join(', ')} e ${last}` : `${last}`
}

function hint(block: WorkoutBlock): string | null {
  if (block.lightEvery === null) return null
  if (block.lightEvery === 1) return `Todas as semanas são leves: ${WHAT_IT_DOES}.`
  const weeks = lightWeeksOf(block)
  if (weeks.length === 0) return `O bloco tem ${plural(block.weeks, 'semana', 'semanas')}: não chega a ter semana leve.`
  return `${weeks.length > 1 ? 'Semanas leves' : 'Semana leve'}: ${listed(weeks)}, com ${WHAT_IT_DOES}.`
}

interface Props {
  block: WorkoutBlock
  onChange: (lightEvery: number | null) => void
}

export function LightWeeksField({ block, onChange }: Props) {
  const readOnly = useReadOnly()
  const rhythm = rhythmOf(block.lightEvery)
  const pick = (next: Rhythm) => {
    switch (next) {
      case 'off':
        return onChange(null)
      case 'all':
        return onChange(1)
      case 'every':
        return onChange(Math.max(2, Math.min(DEFAULT_LIGHT_EVERY, block.weeks)))
    }
  }
  const text = hint(block)
  return (
    <div className="light-weeks">
      <div className="block-fields">
        <label className="block-field">
          <span className="field-label">Semanas leves</span>
          <select
            className="light-weeks-pick"
            aria-label={`Semanas leves de ${block.name}`}
            disabled={readOnly}
            value={rhythm}
            onChange={(e) => {
              const next = e.target.value
              if (isRhythm(next)) pick(next)
            }}
          >
            {RHYTHMS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        {rhythm === 'every' && block.lightEvery !== null && (
          <label className="block-field">
            <span className="field-label">A cada</span>
            <span className="light-weeks-every">
              <CountField
                value={block.lightEvery}
                placeholder={null}
                required
                decimal={false}
                min={2}
                max={MAX_BLOCK_WEEKS}
                label={`Frequência da semana leve de ${block.name}`}
                onCommit={onChange}
              />
              <span className="unit">semanas</span>
            </span>
          </label>
        )}
      </div>
      {text && <p className="hint-text">{text}</p>}
    </div>
  )
}
