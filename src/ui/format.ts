import { daysBetween, fromIsoDate, weekdayOf } from '../domain/dates.ts'
import { ratingWord } from '../domain/rating.ts'
import { equipmentLabel } from '../domain/equipment.ts'
import type { EquipmentId, EquipmentState } from '../domain/equipment.ts'
import type { TimedNote } from '../domain/notes.ts'
import type { IsoDate, LocalDateTime } from '../domain/types.ts'
import type { AppData } from '../modules/storage/session.ts'
import { AFTER_EFFECT_DAYS } from '../domain/sessions.ts'
import { findDay } from '../domain/workouts.ts'
import { rangeText } from '../domain/numbers.ts'
import type { Split, WorkoutPlan, WorkoutSession } from '../domain/workouts.ts'
import { templateDayNames } from '../domain/splits.ts'

const longDate = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })

export const formatLongDate = (date: IsoDate) => longDate.format(fromIsoDate(date))

export const formatPlanned = ({ sets, reps }: { sets: number; reps: { min: number; max: number } }) => `${sets} × ${rangeText(reps)}`

export const splitDayNames = (split: Split) => templateDayNames(split).join(' · ')

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export const formatSetsDone = (done: number, total: number) => `${done}/${plural(total, 'série feita', 'séries feitas')}`

export const quoted = (name: string) => `“${name}”`

export const describeBackup = ({ workoutPlans, workoutSessions, equipment }: AppData): string =>
  [
    plural(workoutPlans.plans.length, 'plano de treino', 'planos de treino'),
    plural(workoutSessions.length, 'treino', 'treinos'),
    plural(equipment.gyms.length, 'local de treino', 'locais de treino'),
  ].join(', ')

export function sessionTitle(session: WorkoutSession, plans: readonly WorkoutPlan[]): string {
  if (session.workoutDayId === null) return 'Treino livre'
  return findDay(plans, session.workoutDayId)?.name ?? 'Dia de treino eliminado'
}

export const formatEndFeel = (session: WorkoutSession): string | null =>
  session.feel === undefined ? null : `no fim: ${ratingWord(session.feel)}`

const monthYear = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' })
const monthOnly = new Intl.DateTimeFormat('pt-PT', { month: 'long' })
export const WEEKDAYS_SHORT = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'] as const
const dayOfMonth = (date: IsoDate) => Number(date.slice(8, 10))

export const formatMonthYear = (month: IsoDate) => {
  const text = monthYear.format(fromIsoDate(month))
  return text.charAt(0).toUpperCase() + text.slice(1)
}
export const formatMonthName = (month: IsoDate) => monthOnly.format(fromIsoDate(month))
export const formatDayNumber = (date: IsoDate) => String(dayOfMonth(date))
export const formatWeekdayDay = (date: IsoDate) => `${WEEKDAYS_SHORT[weekdayOf(date)]}, ${dayOfMonth(date)}`

const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const
const dayMonth = (at: IsoDate | LocalDateTime) => `${Number(at.slice(8, 10))} ${MONTHS_SHORT[Number(at.slice(5, 7)) - 1]}`
const clock = (at: LocalDateTime) => at.slice(11, 16)

export function formatAfterDay(sessionDate: IsoDate, date: IsoDate): string {
  const n = daysBetween(sessionDate, date)
  if (n === 1) return 'Dia seguinte'
  return n <= AFTER_EFFECT_DAYS ? `${n} dias depois` : dayMonth(date)
}

export const formatDaysAgo = (date: IsoDate, today: IsoDate) => {
  const n = daysBetween(date, today)
  return n === 1 ? 'ontem' : `há ${n} dias`
}

export function formatNoteTimes({ createdAt, updatedAt }: TimedNote): string {
  const written = `Escrito a ${dayMonth(createdAt)}, ${clock(createdAt)}`
  if (updatedAt.slice(0, 16) === createdAt.slice(0, 16)) return written
  const sameDay = updatedAt.slice(0, 10) === createdAt.slice(0, 10)
  return `${written} · editado ${sameDay ? '' : `${dayMonth(updatedAt)}, `}${clock(updatedAt)}`
}

export const materialText = (state: EquipmentState, ids: readonly EquipmentId[]): string =>
  ids.length === 0 ? 'Sem material' : ids.map((id) => equipmentLabel(state, id)).join(', ')
