import { ChevronIcon } from './icons.tsx'
import { MoreMenu } from './MoreMenu.tsx'
import type { MenuItem } from './MoreMenu.tsx'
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

export function FocusBar({ title, done, total, hasCardio, onBack, onAddExercise, onAddCardio, onFinish, onDelete }: Props) {
  const readOnly = useReadOnly()
  const items: readonly MenuItem[] = [
    { label: 'Adicionar exercício', run: onAddExercise, danger: false, disabled: readOnly },
    ...(hasCardio ? [] : [{ label: 'Adicionar cardio', run: onAddCardio, danger: false, disabled: readOnly }]),
    { label: FINISH_WORKOUT, run: onFinish, danger: false, disabled: false },
    { label: 'Eliminar treino', run: onDelete, danger: true, disabled: readOnly },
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
        <MoreMenu label="Mais" className="focus-more" items={items} />
      </div>
      <progress className="focus-progress" max={Math.max(total, 1)} value={done} aria-label="Séries feitas" />
    </header>
  )
}
