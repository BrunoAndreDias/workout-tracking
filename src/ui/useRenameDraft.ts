import { useState } from 'react'
import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react'

export function useRenameDraft(name: string, onRename: (name: string) => void) {
  const [draft, setDraft] = useState<string | null>(null)
  const cancel = () => setDraft(null)
  const commit = () => {
    const trimmed = draft?.trim()
    if (trimmed && trimmed !== name) onRename(trimmed)
    setDraft(null)
  }
  return {
    editing: draft !== null,
    start: () => setDraft(name),
    cancel,
    commit,
    inputProps: {
      autoFocus: true,
      value: draft ?? '',
      onChange: (e: ChangeEvent<HTMLInputElement>) => setDraft(e.target.value),
      onFocus: (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select(),
      onBlur: commit,
      onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          commit()
        }
        if (e.key === 'Escape') cancel()
      },
    },
  }
}
