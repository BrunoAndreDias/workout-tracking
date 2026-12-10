import { useState } from 'react'
import type { ChangeEvent, FocusEvent, FormEvent, KeyboardEvent } from 'react'
import type { Outcome } from '../domain/outcome.ts'

export function useRenameDraft(name: string, onRename: (name: string) => Outcome<void>) {
  const [draft, setDraft] = useState<string | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const cancel = () => {
    setDraft(null)
    setRefusal(null)
  }
  return {
    editing: draft !== null,
    refusal,
    start: () => setDraft(name),
    cancel,
    formProps: {
      onSubmit: (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const trimmed = draft?.trim()
        const renamed = trimmed && trimmed !== name ? onRename(trimmed) : null
        if (renamed && !renamed.ok) setRefusal(renamed.error)
        else cancel()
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
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        setDraft(e.target.value)
        setRefusal(null)
      },
      onFocus: (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select(),
    },
  }
}
