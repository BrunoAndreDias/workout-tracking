import type { DialItem } from './DialButton.tsx'

interface ScoreProps {
  label: string
  hint: string | null
  items: readonly DialItem[]
  value: number | null
  disabled: boolean
  onPick: (value: number | null) => void
}

export function ScoreRow({ label, hint, items, value, disabled, onPick }: ScoreProps) {
  const top = items.at(-1)?.value ?? 0
  const picked = value === null ? null : Math.min(value, top)
  return (
    <div className="sheet-section" role="group" aria-label={label}>
      <div className="sheet-title-row">
        <h3 className="sheet-title">{label}</h3>
        {hint !== null && <span className="sheet-hint">{hint}</span>}
      </div>
      <div className="score-row">
        {items.map(({ value: item, text, tone }) => (
          <button key={item} type="button" className={tone === null ? 'score-btn' : `score-btn score-${tone}`} aria-pressed={picked === item} disabled={disabled} onClick={() => onPick(picked === item ? null : item)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}
