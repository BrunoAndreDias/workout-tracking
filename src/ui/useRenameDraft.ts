import { useState } from 'react'
import type { ChangeEvent, FocusEvent, FormEvent, KeyboardEvent } from 'react'

export function useRenameDraft(name: string, onRename: (name: string) => void) {
  const [draft, setDraft] = useState<string | null>(null)
  const cancel = () => setDraft(null)
  return {
    editing: draft !== null,
    start: () => setDraft(name),
    cancel,
    formProps: {
      onSubmit: (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const trimmed = draft?.trim()
        if (trimmed && trimmed !== name) onRename(trimmed)
        setDraft(null)
      },
      onKeyDown: (e: KeyboardEvent<HTMLFormElement>) => {
        if (e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        cancel()
      },
    },
    inputProps: {
      autoFocus: true,
      value: draft ?? '',
      onChange: (e: ChangeEvent<HTMLInputElement>) => setDraft(e.target.value),
      onFocus: (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select(),
    },
  }
}
