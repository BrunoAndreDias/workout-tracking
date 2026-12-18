import { useEffect, useId, useRef, useState } from 'react'
import { ChevronIcon, MoreIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { FINISH_WORKOUT } from './texts.ts'

interface Props {
  title: string
  done: number
  total: number
  hasCardio: boolean
  onBack: () => void
  onAddExercise: () => void
  onAddCardio: () => void
  onFinish: () => void
  onDelete: () => void
}

interface Item {
  readonly label: string
  readonly run: () => void
  readonly danger: boolean
}

export function FocusBar({ title, done, total, hasCardio, onBack, onAddExercise, onAddCardio, onFinish, onDelete }: Props) {
  const readOnly = useReadOnly()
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
  const items: readonly Item[] = [
    { label: 'Adicionar exercício', run: onAddExercise, danger: false },
    ...(hasCardio ? [] : [{ label: 'Adicionar cardio', run: onAddCardio, danger: false }]),
    { label: FINISH_WORKOUT, run: onFinish, danger: false },
    { label: 'Eliminar treino', run: onDelete, danger: true },
  ]
  return (
    <header className="focus-bar">
      <div className="focus-bar-row">
        <button type="button" className="icon-btn focus-back" aria-label="Voltar" onClick={onBack}>
          <ChevronIcon left />
        </button>
        <h2 className="focus-title">{title}</h2>
        <p className="focus-count">
          {done}/{total}
        </p>
        <div className="focus-more" ref={wrap}>
          <button type="button" className="icon-btn" aria-label="Mais" aria-haspopup="menu" aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(!open)}>
            <MoreIcon />
          </button>
          {open && (
            <div id={menuId} className="focus-menu" role="menu" aria-label="Mais">
              {items.map(({ label, run, danger }) => (
                <button
                  key={label}
                  type="button"
                  role="menuitem"
                  className={danger ? 'focus-menu-item danger' : 'focus-menu-item'}
                  disabled={readOnly && label !== FINISH_WORKOUT}
                  onClick={() => {
                    setOpen(false)
                    run()
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <progress className="focus-progress" max={Math.max(total, 1)} value={done} aria-label="Séries feitas" />
    </header>
  )
}
