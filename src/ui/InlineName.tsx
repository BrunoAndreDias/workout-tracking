import { useReadOnly } from './readOnlyContext.ts'
import { useRenameDraft } from './useRenameDraft.ts'

interface Props {
  name: string
  onRename: (name: string) => void
  label: string
}

export function InlineName({ name, onRename, label }: Props) {
  const rename = useRenameDraft(name, onRename)
  const readOnly = useReadOnly()

  if (!rename.editing) {
    return (
      <button
        type="button"
        className="inline-name"
        disabled={readOnly}
        onClick={rename.start}
        aria-label={`${label}: ${name}. Clica para renomear`}
        title="Renomear"
      >
        {name}
      </button>
    )
  }

  return <input className="inline-name-input" aria-label={label} {...rename.inputProps} />
}
