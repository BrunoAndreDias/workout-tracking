import { readsAsCardio } from '../domain/calendar.ts'
import { daysBetween, weekdayOf } from '../domain/dates.ts'
import { ratingWord } from '../domain/rating.ts'
import { equipmentLabel } from '../modules/equipment/equipment.ts'
import { dayNameOf, originOf } from '../modules/workout-session/keptPlan.ts'
import type { EquipmentId, EquipmentState } from '../modules/equipment/equipment.ts'
import type { TimedNote } from '../domain/notes.ts'
import type { IsoDate, LocalDateTime } from '../domain/types.ts'
import type { AppData } from '../modules/storage/session.ts'
import { decimalText, kgText } from '../domain/numbers.ts'
import { AFTER_EFFECT_DAYS } from '../domain/sessions.ts'
import type { Split, WorkoutPlan, WorkoutSession } from '../domain/workouts.ts'
import { templateDayNames } from '../domain/splits.ts'
import { CARDIO, NO_EQUIPMENT, plural } from './texts.ts'

const WEEKDAYS = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'] as const
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const
const monthOf = (date: IsoDate) => MONTHS[Number(date.slice(5, 7)) - 1]

export const formatLongDate = (date: IsoDate) => `${WEEKDAYS[weekdayOf(date)]}, ${dayOfMonth(date)} de ${monthOf(date)}`

export const splitDayNames = (split: Split) => templateDayNames(split).join(' · ')

export const formatSetsDone = (done: number, total: number) => `${done}/${plural(total, 'série feita', 'séries feitas')}`

export const formatLoad = (kg: number | null, reps: number): string => (kg === null ? `${reps} reps` : `${decimalText(kg)} kg × ${reps}`)

export const formatFigures = ({ kg, reps }: { readonly kg: number | null; readonly reps: number | null }): string | null =>
  kg !== null ? `${decimalText(kg)}${reps === null ? '' : ` × ${reps}`}` : reps === null ? null : `${reps} reps`

export function formatSetsRun(sets: readonly { readonly kg: number | null; readonly reps: number | null }[]): string {
  let load: number | null | undefined
  return sets
    .map(({ kg, reps }) => {
      const repsText = reps === null ? '—' : String(reps)
      const loadChanged = load === undefined ? kg !== null : kg !== load
      load = kg
      return loadChanged && kg !== null ? `${kgText(kg)} × ${repsText}` : repsText
    })
    .join(' · ')
}

export function formatSetsAhead(sets: readonly { readonly kg: number | null; readonly reps: number | null; readonly done: boolean }[]): string {
  const done = sets.filter((s) => s.done).length
  const next = sets.find((s) => !s.done)
  const load = next === undefined ? null : next.kg !== null ? `${kgText(next.kg)}${next.reps === null ? '' : ` × ${next.reps}`}` : next.reps === null ? null : `${next.reps} reps`
  if (done > 0) return load === null ? `${done}/${sets.length}` : `${done}/${sets.length} · ${load}`
  return load === null ? plural(sets.length, 'série', 'séries') : `${sets.length} × ${load}`
}

export const describeBackup = ({ workoutPlans, workoutSessions, equipment }: AppData): string =>
  [
    plural(workoutPlans.plans.length, 'plano de treino', 'planos de treino'),
    plural(workoutSessions.length, 'treino', 'treinos'),
    plural(equipment.gyms.length, 'local de treino', 'locais de treino'),
  ].join(', ')

export function sessionTitle(session: WorkoutSession, plans: readonly WorkoutPlan[]): string {
  const origin = originOf(session, plans)
  if (origin.kind === 'free') return 'Treino livre'
  return dayNameOf(origin) ?? 'Dia de treino eliminado'
}

export const calendarTitle = (session: WorkoutSession, plans: readonly WorkoutPlan[]): string => (readsAsCardio(session) ? CARDIO : sessionTitle(session, plans))

export const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export const formatEndFeel = (session: WorkoutSession): string | null =>
  session.feel === undefined ? null : `no fim: ${ratingWord(session.feel)}`

export const WEEKDAYS_SHORT = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'] as const
const dayOfMonth = (date: IsoDate) => Number(date.slice(8, 10))

export const formatMonthYear = (month: IsoDate) => {
  return capitalised(`${monthOf(month)} de ${Number(month.slice(0, 4))}`)
}
export const formatMonthName = (month: IsoDate) => monthOf(month)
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
  ids.length === 0 ? NO_EQUIPMENT : ids.map((id) => equipmentLabel(state, id)).join(', ')
