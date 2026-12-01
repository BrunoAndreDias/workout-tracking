import { parseIsoDate, toIsoDate } from './dates.ts'
import { brandGuard, mint } from './brands.ts'
import { isRecord } from './records.ts'
import type { IsoDate, LocalDateTime } from './types.ts'

export interface TimedNote {
  readonly text: string
  readonly createdAt: LocalDateTime
  readonly updatedAt: LocalDateTime
}

export type Time = string & { readonly __brand: 'Time' }

const isTime = brandGuard<Time>((text) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text))

export const parseTime = (text: string): Time | null => (isTime(text) ? text : null)

export const MIDDAY = mint('12:00', isTime)

const isLocalDateTime = brandGuard<LocalDateTime>((text) => {
  const m = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.exec(text)
  return m !== null && parseIsoDate(m[1]) !== null
})

export const toLocalDateTime = (d: Date): LocalDateTime => mint(`${toIsoDate(d)}T${d.toTimeString().slice(0, 8)}`, isLocalDateTime)

export const atTime = (date: IsoDate, time: Time): LocalDateTime => mint(`${date}T${time}:00`, isLocalDateTime)

const parseLocalDateTime = (s: unknown): LocalDateTime | null => (isLocalDateTime(s) ? s : null)

export function editNote(prev: TimedNote | undefined, text: string, now: LocalDateTime): TimedNote | undefined {
  if (text.trim() === '') return undefined
  if (prev?.text === text) return prev
  return { text, createdAt: prev?.createdAt ?? now, updatedAt: now }
}

export function parseTimedNote(raw: unknown): TimedNote | null {
  if (!isRecord(raw) || typeof raw.text !== 'string' || raw.text.trim() === '') return null
  const createdAt = parseLocalDateTime(raw.createdAt)
  const updatedAt = parseLocalDateTime(raw.updatedAt)
  return createdAt && updatedAt && { text: raw.text, createdAt, updatedAt }
}

export function parseOptionalNote(raw: unknown): TimedNote | null | undefined {
  if (raw === undefined) return undefined
  return parseTimedNote(raw)
}
