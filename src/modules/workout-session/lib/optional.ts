import { editNote } from '../../../domain/notes.ts'
import type { ExerciseId, IsoDate, LocalDateTime } from '../../../domain/types.ts'
import { afterEffectFits } from '../../../domain/workouts.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'

export function withOptional<T, K extends keyof T>(item: T, key: K, value: T[K] | undefined): T {
  if (value === item[key]) return item
  const next = { ...item }
  if (value === undefined) delete next[key]
  else next[key] = value
  return next
}

export function editAfterEffect(session: WorkoutSession, date: IsoDate, exerciseId: ExerciseId | null, text: string, now: LocalDateTime): WorkoutSession {
  if (!afterEffectFits(session, date, exerciseId)) return session
  const after = session.after ?? []
  const i = after.findIndex((a) => a.date === date && a.exerciseId === exerciseId)
  const note = editNote(after[i]?.note, text, now)
  if (note === after[i]?.note) return session
  const rest = after.filter((_, j) => j !== i)
  const next = !note ? rest : i === -1 ? [...after, { date, exerciseId, note }] : after.map((a, j) => (j === i ? { ...a, note } : a))
  return withOptional(session, 'after', next.length > 0 ? next : undefined)
}
