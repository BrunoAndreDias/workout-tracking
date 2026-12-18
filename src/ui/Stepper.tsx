import type { ReactNode } from 'react'
import { useReadOnly } from './readOnlyContext.ts'

interface Props {
  what: string
  canDown: boolean
  canUp: boolean
  onDown: () => void
  onUp: () => void
  children: ReactNode
}

export function Stepper({ what, canDown, canUp, onDown, onUp, children }: Props) {
  const readOnly = useReadOnly()
  return (
    <span className="stepper">
      <button type="button" className="stepper-btn" aria-label={`Menos ${what}`} disabled={readOnly || !canDown} onClick={onDown}>
        −
      </button>
      {children}
      <button type="button" className="stepper-btn" aria-label={`Mais ${what}`} disabled={readOnly || !canUp} onClick={onUp}>
        +
      </button>
    </span>
  )
}
