import { describe, expect, it } from 'vitest'
import { freshEquipment } from '../modules/equipment/equipment.ts'
import type { AppData } from '../modules/storage/session.ts'
import { B, date, P, session, trained, at, TODAY } from '../domain/workoutFixtures.ts'
import { CASA, material } from '../modules/equipment/testing.ts'
import { NO_PLANS, plansAfter } from '../modules/workout-plan/plansAfter.ts'
import { addDays, fromIsoDate } from '../domain/dates.ts'
import { describeBackup, formatAfterDay, sessionTitle, formatDaysAgo, formatEndFeel, formatLongDate, formatMonthName, formatMonthYear, formatNoteTimes, formatSetsAhead, formatSetsDone, formatSetsRun, formatWeekdayDay } from './format.ts'
import { freshSettings } from '../modules/settings/settings.ts'

describe('pt-PT formatting', () => {
  it('writes a calendar month and its days', () => {
    expect(formatMonthYear(date('2026-11-01'))).toBe('Novembro de 2026')
    expect(formatMonthName(date('2026-11-01'))).toBe('novembro')
    expect(formatWeekdayDay(date('2026-11-26'))).toBe('qui, 26')
    expect(formatWeekdayDay(date('2026-11-01'))).toBe('dom, 1')
  })

  it('writes a date with its weekday and month in full', () => {
    expect(formatLongDate(date('2026-12-14'))).toBe('segunda-feira, 14 de dezembro')
    expect(formatLongDate(date('2026-03-01'))).toBe('domingo, 1 de março')
  })

  it('writes every date and month as Intl does for pt-PT', () => {
    const long = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })
    const monthYear = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' })
    for (let day = date('2025-12-29'); day < date('2028-01-03'); day = addDays(day, 1)) {
      const text = monthYear.format(fromIsoDate(day))
      expect(formatLongDate(day)).toBe(long.format(fromIsoDate(day)))
      expect(formatMonthYear(day)).toBe(text.charAt(0).toUpperCase() + text.slice(1))
    }
  })

  it('counts the sets done against the total, singular for one', () => {
    expect(formatSetsDone(1, 1)).toBe('1/1 série feita')
    expect(formatSetsDone(0, 1)).toBe('0/1 série feita')
    expect(formatSetsDone(3, 5)).toBe('3/5 séries feitas')
  })

  it('writes the sets of a finished exercise, the load only where it changes', () => {
    const set = (kg: number | null, reps: number) => ({ kg, reps })
    expect(formatSetsRun([set(35, 7), set(35, 7), set(35, 7)])).toBe('35 kg × 7 · 7 · 7')
    expect(formatSetsRun([set(35, 7), set(35, 7), set(37.5, 6)])).toBe('35 kg × 7 · 7 · 37,5 kg × 6')
    expect(formatSetsRun([set(null, 12), set(null, 10)])).toBe('12 · 10')
    expect(formatSetsRun([set(null, 12), set(20, 8), set(null, 10)])).toBe('12 · 20 kg × 8 · 10')
    expect(formatSetsRun([])).toBe('')
  })

  it('writes the sets ahead of a folded exercise: how many, or how many are done, and the next set’s load', () => {
    const set = (kg: number | null, reps: number | null, done = false) => ({ kg, reps, done })
    expect(formatSetsAhead([set(45, 9), set(45, 9), set(45, 9)])).toBe('3 × 45 kg × 9')
    expect(formatSetsAhead([set(45, 9, true), set(47.5, 8), set(47.5, 8)])).toBe('1/3 · 47,5 kg × 8')
    expect(formatSetsAhead([set(null, 12), set(null, 12)])).toBe('2 × 12 reps')
    expect(formatSetsAhead([set(20, null)])).toBe('1 × 20 kg')
    expect(formatSetsAhead([set(null, null), set(null, null), set(null, null)])).toBe('3 séries')
    expect(formatSetsAhead([set(null, 8, true), set(null, null)])).toBe('1/2')
  })

  it('writes how a session felt at the end, or nothing without a feel', () => {
    expect(formatEndFeel({ ...session('s1', '2026-11-26', []), feel: 4 })).toBe('no fim: Bem')
    expect(formatEndFeel(session('s2', '2026-11-26', []))).toBeNull()
  })
})

describe('session titles', () => {
  const plans = plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', today: TODAY }], NO_PLANS).plans
  const upper = plans[0].blocks[0].days[0]

  it('names a session by the day name it saved, such as Push before its day became Upper, and by the plan day when it saved none', () => {
    expect(sessionTitle({ ...session('s1', '2026-12-11', [], upper.id), dayName: 'Push' }, plans)).toBe('Push')
    expect(sessionTitle(session('s2', '2026-05-01', [], upper.id), plans)).toBe('Upper')
  })

  it('names a session started blank Treino livre, and one whose day was removed by the day name it saved', () => {
    expect(sessionTitle(session('s1', '2026-12-11', []), plans)).toBe('Treino livre')
    expect(sessionTitle({ ...session('s2', '2026-12-11', [], 'gone'), dayName: 'Push' }, plans)).toBe('Push')
  })

  it('names a session whose day was removed and that saved no day name Dia de treino eliminado', () => {
    expect(sessionTitle(session('s2', '2026-12-11', [], 'gone'), plans)).toBe('Dia de treino eliminado')
  })
})

describe('note times', () => {
  const note = (createdAt: string, updatedAt: string) => ({ text: 'x', createdAt: at(createdAt), updatedAt: at(updatedAt) })

  it('shows only when it was written while the edit falls in the same minute', () => {
    expect(formatNoteTimes(note('2026-10-06T18:50:05', '2026-10-06T18:50:59'))).toBe('Escrito a 6 out, 18:50')
  })

  it('adds the edit time on the same day', () => {
    expect(formatNoteTimes(note('2026-10-06T18:50:05', '2026-10-06T19:02:00'))).toBe('Escrito a 6 out, 18:50 · editado 19:02')
  })

  it('repeats the date when edited on another day', () => {
    expect(formatNoteTimes(note('2026-01-31T23:59:00', '2026-02-01T00:10:00'))).toBe('Escrito a 31 jan, 23:59 · editado 1 fev, 00:10')
  })
})

describe('After-effect days', () => {
  it('names the day after a session, then counts days, then gives the date', () => {
    expect(['2026-10-07', '2026-10-08', '2026-10-09', '2026-10-13'].map((on) => formatAfterDay(date('2026-10-06'), date(on)))).toEqual(['Dia seguinte', '2 dias depois', '3 dias depois', '13 out'])
  })

  it('says how long before a date a session was, across a month', () => {
    expect([date('2026-09-30'), date('2026-09-29')].map((on) => formatDaysAgo(on, date('2026-10-01')))).toEqual(['ontem', 'há 2 dias'])
  })
})

describe('Backup summary', () => {
  const empty: AppData = { exercises: [], workoutPlans: { plans: [], activePlanId: null }, workoutSessions: [], equipment: freshEquipment(), settings: freshSettings() }

  it('counts one of each in the singular', () => {
    const data: AppData = { ...empty, workoutPlans: plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ulf', today: TODAY }], NO_PLANS), workoutSessions: [trained('2026-05-01')], equipment: material({ type: 'addGym', gymId: CASA, name: 'Casa' }) }
    expect(describeBackup(data)).toBe('1 plano de treino, 1 treino, 1 local de treino')
  })

  it('counts none in the plural', () => {
    expect(describeBackup(empty)).toBe('0 planos de treino, 0 treinos, 0 locais de treino')
  })
})
