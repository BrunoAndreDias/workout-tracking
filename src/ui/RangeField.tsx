import { INVALID, rangeText } from '../domain/numbers.ts'
import type { Typed } from '../domain/numbers.ts'
import { parseRepRange } from '../domain/workouts.ts'
import type { RepRange } from '../domain/workouts.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useDraftText } from './useDraftText.ts'

function parse(text: string): Typed<RepRange> {
  const value = parseRepRange(text)
  return value === null ? INVALID : { kind: 'value', value }
}

export function RangeField({ value, label, onCommit }: { value: RepRange; label: string; onCommit: (value: RepRange) => void }) {
  const draft = useDraftText(value, rangeText, parse, onCommit)
  const readOnly = useReadOnly()
  return <input className="count-input reps-input" type="text" aria-label={label} disabled={readOnly} onFocus={(e) => e.currentTarget.select()} {...draft} />
}
