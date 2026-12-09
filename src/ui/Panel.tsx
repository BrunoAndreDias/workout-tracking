import { useEffect, useId, useRef } from 'react'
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

let opener: HTMLElement | null = null

document.addEventListener(
  'focusin',
  ({ target }) => {
    if (target instanceof HTMLElement && !target.closest('.panel')) opener = target
  },
  true,
)

export function Panel({ eyebrow, title, onClose, head, onEscape, children }: Props) {
  const titleId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const returnTo = useRef(opener)

  useEffect(() => {
    const panel = ref.current
    if (!panel) return
    if (!panel.contains(document.activeElement)) panel.focus()
    const lostFocus = new MutationObserver(() => {
      if (document.activeElement === document.body) panel.focus()
    })
    lostFocus.observe(panel, { childList: true, subtree: true })
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      lostFocus.disconnect()
      document.body.style.overflow = overflow
      if (returnTo.current?.isConnected) returnTo.current.focus()
    }
  }, [])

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
        onBlur={(e) => {
          if (document.hasFocus() && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.focus()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') (onEscape ?? onClose)()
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
