import { useId } from 'react'
import type { Outcome } from '../domain/outcome.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useRenameDraft } from './useRenameDraft.ts'

interface Props {
  name: string
  onRename: (name: string) => Outcome<void>
  label: string
  className?: string
}

export function InlineName({ name, onRename, label, className }: Props) {
  const rename = useRenameDraft(name, onRename)
  const readOnly = useReadOnly()
  const refusalId = useId()

  if (!rename.editing) {
    return (
      <button
        type="button"
        className={`inline-name ${className ?? ''}`}
        disabled={readOnly}
        onClick={rename.start}
        aria-label={`${label}: ${name}. Clica para renomear`}
        title="Renomear"
      >
        {name}
      </button>
    )
  }

  return (
    <form className="inline-name-form" {...rename.formProps}>
      <input
        className={`inline-name-input ${className ?? ''}`}
        aria-label={label}
        aria-invalid={rename.refusal !== null}
        aria-describedby={rename.refusal !== null ? refusalId : undefined}
        enterKeyHint="done"
        {...rename.inputProps}
        onBlur={rename.cancel}
      />
      {rename.refusal !== null && (
        <span id={refusalId} className="hint-text inline-name-refusal" role="status">
          {rename.refusal}
        </span>
      )}
    </form>
  )
}
