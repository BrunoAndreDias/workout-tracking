import { DictateButton } from '../dictation/DictateButton.tsx'
import { toLocalDateTime } from '../domain/notes.ts'
import type { TimedNote } from '../domain/notes.ts'
import type { LocalDateTime } from '../domain/types.ts'
import { formatNoteTimes } from './format.ts'
import { useReadOnly } from './readOnlyContext.ts'

interface Props {
  note: TimedNote | undefined
  label: string
  placeholder: string
  rows?: number
  id?: string
  onEdit: (text: string, now: LocalDateTime) => void
}

export function TimedNoteField({ note, label, placeholder, rows = 2, id, onEdit }: Props) {
  const text = note?.text ?? ''
  const readOnly = useReadOnly()
  const edit = (next: string) => onEdit(next, toLocalDateTime(new Date()))
  return (
    <div className="note-field">
      <textarea id={id} className="notes-input grows" aria-label={label} placeholder={placeholder} rows={rows} disabled={readOnly} value={text} onChange={(e) => edit(e.target.value)} />
      {!readOnly && <DictateButton value={text} onChange={edit} />}
      {note && <p className="note-times">{formatNoteTimes(note)}</p>}
    </div>
  )
}
