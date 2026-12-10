import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CloseIcon } from './icons.tsx'

interface Props {
  eyebrow: string
  title: string
  onClose: () => void
  head: ReactNode
  onEscape: (() => void) | null
  children: ReactNode
}

export function Panel({ eyebrow, title, onClose, head, onEscape, children }: Props) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)
  const closedByUnmount = useRef(false)
  const [shown, setShown] = useState(false)
  const escape = onEscape ?? onClose

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    setShown(true)
    return () => {
      closedByUnmount.current = true
      dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="panel-layer"
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        escape()
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        escape()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onClose={(e) => {
        if (e.target !== e.currentTarget) return
        if (closedByUnmount.current) closedByUnmount.current = false
        else onClose()
      }}
    >
      {shown && (
        <div className="panel">
          <div className="panel-top">
            <div className="panel-title-row">
              <div>
                <div className="panel-eyebrow">{eyebrow}</div>
                <h2 id={titleId} className="panel-title">{title}</h2>
              </div>
              <button type="button" className="icon-btn panel-close" aria-label="Fechar" onClick={onClose}>
                <CloseIcon size={18} />
              </button>
            </div>
            {head}
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
