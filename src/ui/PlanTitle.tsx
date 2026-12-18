import { useState } from 'react'
import { DONE } from '../domain/outcome.ts'
import { MoreIcon, PencilIcon } from './icons.tsx'
import { Panel } from './Panel.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { useRenameDraft } from './useRenameDraft.ts'

interface PlanMenu {
  readonly note: string
  readonly onNew: () => void
}

interface Props {
  name: string
  menu: PlanMenu | null
  onRename: (name: string) => void
  onDelete: () => void
}

export function PlanTitle({ name, menu, onRename, onDelete }: Props) {
  const rename = useRenameDraft(name, (renamed) => {
    onRename(renamed)
    return DONE
  })
  const readOnly = useReadOnly()
  const [open, setOpen] = useState(false)
  if (!menu && open) setOpen(false)
  const run = (action: () => void) => () => {
    setOpen(false)
    action()
  }

  if (!rename.editing) {
    return (
      <div className="plan-title-row">
        <h2 className="workout-plan-title">{name}</h2>
        {menu ? (
          <button type="button" className="icon-btn plan-more" aria-label="Mais" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <MoreIcon />
          </button>
        ) : (
          <>
            <button type="button" className="icon-btn" aria-label="Mudar o nome do plano" title="Mudar nome" disabled={readOnly} onClick={rename.start}>
              <PencilIcon />
            </button>
            <button type="button" className="link-btn danger plan-delete" disabled={readOnly} onClick={onDelete}>
              Eliminar
            </button>
          </>
        )}
        {menu && open && (
          <Panel eyebrow="Plano de treino" title="Mais" onClose={() => setOpen(false)} head={null} onEscape={null}>
            <div className="panel-body plan-menu">
              <p className="muted plan-menu-note">{menu.note}</p>
              <button type="button" className="secondary plan-menu-item" disabled={readOnly} onClick={run(rename.start)}>
                Mudar o nome
              </button>
              <button type="button" className="secondary plan-menu-item" disabled={readOnly} onClick={run(menu.onNew)}>
                Novo plano
              </button>
              <button type="button" className="secondary plan-menu-item plan-menu-danger" disabled={readOnly} onClick={run(onDelete)}>
                Eliminar plano
              </button>
            </div>
          </Panel>
        )}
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
