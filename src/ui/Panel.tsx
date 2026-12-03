import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CloseIcon } from './icons.tsx'

interface Props {
  eyebrow: string
  title: string
  onClose: () => void
  head?: ReactNode
  onEscape?: () => void
  children: ReactNode
}

export function Panel({ eyebrow, title, onClose, head, onEscape = onClose, children }: Props) {
  const titleId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [focusBeforeOpen] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null))

  useEffect(() => {
    const panel = ref.current
    if (!panel) return
    if (!panel.contains(document.activeElement)) panel.focus()
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      if (focusBeforeOpen?.isConnected) focusBeforeOpen.focus()
    }
  }, [focusBeforeOpen])

  return (
    <div className="panel-layer">
      <button type="button" className="scrim" aria-label="Fechar painel" tabIndex={-1} onClick={onClose} />
      <div
        ref={ref}
        className="panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onEscape()
        }}
      >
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
    </div>
  )
}
