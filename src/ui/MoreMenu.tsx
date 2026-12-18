import { useEffect, useId, useRef, useState } from 'react'
import { MoreIcon } from './icons.tsx'

export interface MenuItem {
  readonly label: string
  readonly run: () => void
  readonly danger: boolean
  readonly disabled: boolean
}

interface Props {
  label: string
  className: string
  items: readonly MenuItem[]
}

export function MoreMenu({ label, className, items }: Props) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => event.target instanceof Node && !wrap.current?.contains(event.target) && setOpen(false)
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div className={`more ${className}`} ref={wrap}>
      <button type="button" className="icon-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(!open)}>
        <MoreIcon />
      </button>
      {open && (
        <div id={menuId} className="more-menu" role="menu" aria-label={label}>
          {items.map(({ label: itemLabel, run, danger, disabled }) => (
            <button
              key={itemLabel}
              type="button"
              role="menuitem"
              className={danger ? 'more-menu-item danger' : 'more-menu-item'}
              disabled={disabled}
              onClick={() => {
                setOpen(false)
                run()
              }}
            >
              {itemLabel}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
