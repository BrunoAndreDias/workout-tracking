import { useRef, useState } from 'react'
import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react'
import type { Typed } from '../domain/numbers.ts'

export function useDraftText<T>(value: T, format: (value: T) => string, parse: (text: string) => Typed<T>, onCommit: (value: T) => void) {
  const [text, setText] = useState<string | null>(null)
  const atFocus = useRef<{ value: T } | null>(null)
  return {
    value: text ?? format(value),
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      setText(e.target.value)
      const typed = parse(e.target.value)
      switch (typed.kind) {
        case 'value':
          onCommit(typed.value)
          break
        case 'empty':
        case 'invalid':
          if (atFocus.current && format(atFocus.current.value) !== format(value)) onCommit(atFocus.current.value)
          break
      }
    },
    onFocus: (e: FocusEvent<HTMLInputElement>) => {
      atFocus.current = { value }
      e.currentTarget.select()
    },
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== 'Escape' || !atFocus.current) return
      const original = atFocus.current.value
      const changed = format(original) !== format(value)
      if (!changed && text === null) return
      e.preventDefault()
      e.stopPropagation()
      if (changed) onCommit(original)
      setText(null)
    },
    onBlur: () => {
      atFocus.current = null
      setText(null)
    },
  }
}
