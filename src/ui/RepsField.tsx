import { MAX_TYPED, parseTyped } from '../domain/numbers.ts'
import type { Typed } from '../domain/numbers.ts'
import type { RepRange } from '../domain/workouts.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useDraftText } from './useDraftText.ts'

interface Props {
  edge: 'min' | 'max'
  reps: RepRange
  label: string
  onCommit: (reps: RepRange) => void
}

function parse(edge: 'min' | 'max', reps: RepRange, text: string): Typed<RepRange> {
  const typed = parseTyped(text, false, 1, MAX_TYPED)
  if (typed.kind !== 'value') return typed.kind === 'empty' ? { kind: 'invalid' } : typed
  const n = typed.value
  if (edge === 'min') return { kind: 'value', value: { min: n, max: Math.max(n, reps.max) } }
  return n < reps.min ? { kind: 'invalid' } : { kind: 'value', value: { min: reps.min, max: n } }
}

export function RepsField({ edge, reps, label, onCommit }: Props) {
  const readOnly = useReadOnly()
  const draft = useDraftText(reps, (r) => String(r[edge]), (text) => parse(edge, reps, text), onCommit)
  return <input className="count-input" type="text" inputMode="numeric" aria-label={label} disabled={readOnly} {...draft} />
}
