import { useState } from 'react'
import { newCustomEquipmentId } from '../modules/equipment/equipmentChange.ts'
import { materialListText, NEW_GYM_NAME, reviewMaterialList } from '../modules/equipment/materialList.ts'
import type { MaterialListReview } from '../modules/equipment/materialList.ts'
import { isGymId, newId } from '../domain/ids.ts'
import { useEquipment } from './equipmentContext.ts'
import { Panel } from './Panel.tsx'
import { NOTHING_TO_CHANGE } from './texts.ts'

type Copied = 'copied' | 'by-hand' | null

export function CopyList() {
  const { state } = useEquipment()
  const [copied, setCopied] = useState<Copied>(null)
  const text = materialListText(state)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('copied')
    } catch {
      setCopied('by-hand')
    }
  }
  return (
    <>
      <button type="button" className="link-btn" onClick={() => void copy()}>
        Copiar lista
      </button>
      {copied === 'copied' && (
        <span className="muted hint" role="status">
          Lista copiada
        </span>
      )}
      {copied === 'by-hand' && (
        <div className="material-list-copy">
          <p className="hint-text" role="status">
            Não deu para copiar sozinho. Copia a lista daqui.
          </p>
          <textarea className="notes-input" aria-label="Lista de material para copiar" readOnly rows={Math.max(3, text.split('\n').length)} value={text} onFocus={(e) => e.target.select()} />
        </div>
      )}
    </>
  )
}

function ReviewLines({ review }: { review: MaterialListReview }) {
  const { state } = useEquipment()
  const creating = state.activeGymId === null
  if (review.action === null) {
    return (
      <p className="hint-text" role="status">
        {NOTHING_TO_CHANGE}
      </p>
    )
  }
  const names = (label: string, list: readonly string[], marked: boolean) =>
    list.length > 0 && (
      <>
        <h3 className="material-list-sub">{label}</h3>
        <ul className="material-list-names" aria-label={label}>
          {list.map((n) => (
            <li key={n}>
              {n}
              {marked && review.novel.includes(n) && <span className="changed-tag">novo</span>}
            </li>
          ))}
        </ul>
      </>
    )
  return (
    <>
      {creating && <p className="hint-text">Cria o local {NEW_GYM_NAME} e usa-o.</p>}
      {names('Entra', review.added, true)}
      {names('Sai', review.removed, false)}
    </>
  )
}

function PastePanel({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useEquipment()
  const [text, setText] = useState('')
  const [review, setReview] = useState<MaterialListReview | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const edit = (next: string) => {
    setText(next)
    setReview(null)
    setRefusal(null)
  }
  const check = () => {
    const result = reviewMaterialList(state, text, { gymId: newId(isGymId), materialId: newCustomEquipmentId })
    setRefusal(result.ok ? null : result.error)
    setReview(result.ok ? result.value : null)
  }
  const replace = () => {
    if (review?.action) dispatch(review.action)
    onClose()
  }
  return (
    <Panel eyebrow="Material" title="Colar lista" onClose={onClose} head={null} onEscape={null}>
      <div className="panel-body material-list-body">
        <p className="muted hint">Um nome de material por linha. O material do local ativo passa a ser só o desta lista.</p>
        <textarea className="notes-input" aria-label="Lista de material" rows={9} value={text} onChange={(e) => edit(e.target.value)} />
        {refusal !== null && (
          <p className="hint-text" role="status">
            {refusal}
          </p>
        )}
        {review && <ReviewLines review={review} />}
      </div>
      <div className="panel-foot form-actions">
        {review?.action ? (
          <button type="button" className="primary" onClick={replace}>
            Substituir
          </button>
        ) : (
          <button type="button" className="primary" onClick={check}>
            Rever
          </button>
        )}
        <button type="button" className="secondary" onClick={onClose}>
          Cancelar
        </button>
      </div>
    </Panel>
  )
}

export function PasteList({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="link-btn" disabled={disabled} onClick={() => setOpen(true)}>
        Colar lista
      </button>
      {open && <PastePanel onClose={() => setOpen(false)} />}
    </>
  )
}
