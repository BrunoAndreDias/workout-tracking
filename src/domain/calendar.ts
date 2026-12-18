import { brandGuard, mint } from './brands.ts'
import { addDays, weekdayOf } from './dates.ts'
import type { IsoDate } from './types.ts'
import { countedCardioMinutes } from './sessionCardio.ts'
import { loggedCounts } from './workouts.ts'
import type { WorkoutSession } from './workouts.ts'

type Month = IsoDate & { readonly __month: true }

const isMonth = brandGuard<Month>((text) => /^\d{4}-(0[1-9]|1[0-2])-01$/.test(text))

export const monthOf = (date: IsoDate): Month => mint(`${date.slice(0, 8)}01`, isMonth)

export function addMonths(month: Month, n: number): Month {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n
  return mint(`${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`, isMonth)
}

export function monthWeeks(month: Month): (IsoDate | null)[][] {
  const days: (IsoDate | null)[] = Array(weekdayOf(month)).fill(null)
  for (let d: IsoDate = month; monthOf(d) === month; d = addDays(d, 1)) days.push(d)
  while (days.length % 7 !== 0) days.push(null)
  return Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7))
}

export const readsAsCardio = (session: WorkoutSession): boolean => loggedCounts(session).sets === 0 && countedCardioMinutes(session) > 0

export const marksDate = (session: WorkoutSession): boolean => loggedCounts(session).sets > 0 || readsAsCardio(session)

export function sessionsInMonth(sessions: readonly WorkoutSession[], month: Month): Map<IsoDate, WorkoutSession[]> {
  const byDate = new Map<IsoDate, WorkoutSession[]>()
  for (const s of sessions) {
    if (monthOf(s.date) !== month || !marksDate(s)) continue
    const sameDate = byDate.get(s.date)
    if (sameDate) sameDate.push(s)
    else byDate.set(s.date, [s])
  }
  return byDate
}
