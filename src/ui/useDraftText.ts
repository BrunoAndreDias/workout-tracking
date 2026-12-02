import { useState } from 'react'
import type { ChangeEvent } from 'react'
import type { Typed } from '../domain/numbers.ts'

export function useDraftText<T>(value: T, format: (value: T) => string, parse: (text: string) => Typed<T>, onCommit: (value: T) => void) {
  const [text, setText] = useState<string | null>(null)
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
          break
      }
    },
    onBlur: () => setText(null),
  }
}
