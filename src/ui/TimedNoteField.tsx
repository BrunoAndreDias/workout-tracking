import { DictateButton } from './DictateButton.tsx'
import { toLocalDateTime } from '../domain/notes.ts'
import type { TimedNote } from '../domain/notes.ts'
import type { LocalDateTime } from '../domain/types.ts'
import { formatNoteTimes } from './format.ts'
import { useReadOnly } from './readOnlyContext.ts'

interface Props {
  note: TimedNote | undefined
  label: string
  placeholder: string
  id: string | null
  onEdit: (text: string, now: LocalDateTime) => void
  onAppend: (text: string, now: LocalDateTime) => void
}

export function TimedNoteField({ note, label, placeholder, id, onEdit, onAppend }: Props) {
  const text = note?.text ?? ''
  const readOnly = useReadOnly()
  const edit = (next: string) => onEdit(next, toLocalDateTime(new Date()))
  return (
    <div className="note-field">
      <textarea id={id ?? undefined} className="notes-input grows" aria-label={label} placeholder={placeholder} rows={2} disabled={readOnly} value={text} onChange={(e) => edit(e.target.value)} />
      {!readOnly && <DictateButton onText={(dictated) => onAppend(dictated, toLocalDateTime(new Date()))} />}
      {note && <p className="note-times">{formatNoteTimes(note)}</p>}
    </div>
  )
}
