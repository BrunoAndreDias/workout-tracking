import { decimalText, parseTyped } from '../domain/numbers.ts'
import type { Typed } from '../domain/numbers.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useDraftText } from './useDraftText.ts'

type Props = {
  label: string
  decimal: boolean
  min: number
  max: number
  placeholder?: string
  className?: string
} & ({ required: true; value: number; onCommit: (value: number) => void } | { required: false; value: number | null; onCommit: (value: number | null) => void })

const countText = (value: number | null) => (value === null ? '' : decimalText(value))

export function CountField(props: Props) {
  const { label, decimal, min, max, placeholder, className = 'count-input' } = props
  const parse = (text: string): Typed<number | null> => {
    const typed = parseTyped(text, decimal, min, max)
    switch (typed.kind) {
      case 'empty':
        return props.required ? typed : { kind: 'value', value: null }
      case 'invalid':
      case 'value':
        return typed
    }
  }
  const commit = (n: number | null) => {
    if (!props.required) props.onCommit(n)
    else if (n !== null) props.onCommit(n)
  }
  const draft = useDraftText(props.value, countText, parse, commit)
  const readOnly = useReadOnly()
  return (
    <input
      className={className}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      aria-label={label}
      placeholder={placeholder}
      disabled={readOnly}
      {...draft}
    />
  )
}
