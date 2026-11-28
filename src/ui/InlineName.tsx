import { useRenameDraft } from './useRenameDraft.ts'

interface Props {
  name: string
  onRename: (name: string) => void
  label: string
  className?: string
}

export function InlineName({ name, onRename, label, className }: Props) {
  const rename = useRenameDraft(name, onRename)

  if (!rename.editing) {
    return (
      <button
        type="button"
        className={`inline-name ${className ?? ''}`}
        onClick={rename.start}
        aria-label={`${label}: ${name}. Clique para renomear`}
        title="Renomear"
      >
        {name}
      </button>
    )
  }

  return <input className={`inline-name-input ${className ?? ''}`} aria-label={label} {...rename.inputProps} />
}
