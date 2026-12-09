import { useReadOnly } from './readOnlyContext.ts'
import { useRenameDraft } from './useRenameDraft.ts'

interface Props {
  name: string
  onRename: (name: string) => void
  label: string
  className?: string
}

export function InlineName({ name, onRename, label, className }: Props) {
  const rename = useRenameDraft(name, onRename)
  const readOnly = useReadOnly()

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
      <input className={`inline-name-input ${className ?? ''}`} aria-label={label} enterKeyHint="done" onBlur={rename.cancel} {...rename.inputProps} />
    </form>
  )
}
