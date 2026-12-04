import { brandGuard, mint } from './brands.ts'
import type { IsoDate } from './types.ts'

const pad = (n: number) => String(n).padStart(2, '0')

const formatDate = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function isCalendarDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  return m !== null && formatDate(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) === s
}

const isIsoDate = brandGuard<IsoDate>(isCalendarDate)

export const toIsoDate = (d: Date): IsoDate => mint(formatDate(d), isIsoDate)

export function parseIsoDate(s: string): IsoDate | null {
  return isIsoDate(s) ? s : null
}

export function fromIsoDate(date: IsoDate): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export const daysBetween = (from: IsoDate, to: IsoDate): number => Math.round((fromIsoDate(to).getTime() - fromIsoDate(from).getTime()) / 86_400_000)

export function addDays(date: IsoDate, n: number): IsoDate {
  const d = fromIsoDate(date)
  d.setDate(d.getDate() + n)
  return toIsoDate(d)
}

export const weekdayOf = (date: IsoDate): number => (fromIsoDate(date).getDay() + 6) % 7

const mondays = new Map<IsoDate, IsoDate>()

export function mondayOf(date: IsoDate): IsoDate {
  let monday = mondays.get(date)
  if (monday === undefined) mondays.set(date, (monday = addDays(date, -weekdayOf(date))))
  return monday
}
