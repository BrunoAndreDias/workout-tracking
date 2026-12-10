import { useState } from 'react'
import { PlusIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'

interface Choice {
  readonly label: string
  readonly onPick: () => void
}

export function AddChoice({ choices }: { choices: readonly Choice[] }) {
  const [open, setOpen] = useState(false)
  const readOnly = useReadOnly()
  return (
    <div className="add-choice">
      <button type="button" className="text-btn" aria-expanded={open} disabled={readOnly} onClick={() => setOpen(!open)}>
        <PlusIcon size={16} />
        Adicionar
      </button>
      {open && (
        <span className="add-choice-options">
          {choices.map((c) => (
            <button
              key={c.label}
              type="button"
              className="secondary"
              disabled={readOnly}
              onClick={() => {
                setOpen(false)
                c.onPick()
              }}
            >
              {c.label}
            </button>
          ))}
        </span>
      )}
    </div>
  )
}
