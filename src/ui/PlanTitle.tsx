import { DONE } from '../domain/outcome.ts'
import { PencilIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { useRenameDraft } from './useRenameDraft.ts'

interface Props {
  name: string
  onRename: (name: string) => void
  onDelete: () => void
}

export function PlanTitle({ name, onRename, onDelete }: Props) {
  const rename = useRenameDraft(name, (renamed) => {
    onRename(renamed)
    return DONE
  })
  const readOnly = useReadOnly()

  if (!rename.editing) {
    return (
      <div className="plan-title-row">
        <h2 className="workout-plan-title">{name}</h2>
        <button type="button" className="icon-btn" aria-label="Mudar o nome do plano" title="Mudar nome" disabled={readOnly} onClick={rename.start}>
          <PencilIcon />
        </button>
        <button type="button" className="link-btn danger plan-delete" disabled={readOnly} onClick={onDelete}>
          Eliminar
        </button>
      </div>
    )
  }

  return (
    <form className="plan-title-form" {...rename.formProps}>
      <input className="field-input plan-title-input" aria-label="Nome do plano de treino" enterKeyHint="done" {...rename.inputProps} />
      <button type="submit" className="primary">
        Guardar
      </button>
      <button type="button" className="secondary" onClick={rename.cancel}>
        Cancelar
      </button>
    </form>
  )
}
