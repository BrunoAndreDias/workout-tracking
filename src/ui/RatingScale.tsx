import { RATINGS } from '../domain/rating.ts'
import type { Rating } from '../domain/rating.ts'
import { useReadOnly } from './readOnlyContext.ts'

interface Props {
  label: string
  value: Rating | undefined
  onPick: (rating: Rating | null) => void
}

export function RatingScale({ label, value, onPick }: Props) {
  const readOnly = useReadOnly()
  return (
    <div className="rating-scale">
      {RATINGS.map((r) => (
        <button
          key={r.value}
          type="button"
          className="rating-pick"
          aria-pressed={value === r.value}
          aria-label={`${label}: ${r.label}`}
          disabled={readOnly}
          onClick={() => onPick(value === r.value ? null : r.value)}
        >
          {r.label}
        </button>
      ))}
    </div>
  )
}
