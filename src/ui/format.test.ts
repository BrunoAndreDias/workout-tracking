import { describe, expect, it } from 'vitest'
import { freshEquipment } from '../modules/equipment/equipment.ts'
import type { AppData } from '../modules/storage/session.ts'
import { B, date, P, session, trained, at, TODAY } from '../domain/workoutFixtures.ts'
import { CASA, material } from '../modules/equipment/testing.ts'
import { NO_PLANS, plansAfter } from '../modules/workout-plan/plansAfter.ts'
import { describeBackup, formatAfterDay, formatDaysAgo, formatEndFeel, formatMonthName, formatMonthYear, formatNoteTimes, formatPlanned, formatSetsDone, formatWeekdayDay } from './format.ts'
import { freshSettings } from '../modules/settings/settings.ts'

describe('pt-PT formatting', () => {
  it('writes a planned exercise', () => {
    expect(formatPlanned({ sets: 3, reps: { min: 8, max: 12 } })).toBe('3 × 8–12')
    expect(formatPlanned({ sets: 4, reps: { min: 6, max: 6 } })).toBe('4 × 6')
  })

  it('writes a calendar month and its days', () => {
    expect(formatMonthYear(date('2026-11-01'))).toBe('Novembro de 2026')
    expect(formatMonthName(date('2026-11-01'))).toBe('novembro')
    expect(formatWeekdayDay(date('2026-11-26'))).toBe('qui, 26')
    expect(formatWeekdayDay(date('2026-11-01'))).toBe('dom, 1')
  })

  it('counts the sets done against the total, singular for one', () => {
    expect(formatSetsDone(1, 1)).toBe('1/1 série feita')
    expect(formatSetsDone(0, 1)).toBe('0/1 série feita')
    expect(formatSetsDone(3, 5)).toBe('3/5 séries feitas')
  })

  it('writes how a session felt at the end, or nothing without a feel', () => {
    expect(formatEndFeel({ ...session('s1', '2026-11-26', []), feel: 4 })).toBe('no fim: Bem')
    expect(formatEndFeel(session('s2', '2026-11-26', []))).toBeNull()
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
    const data: AppData = { ...empty, workoutPlans: plansAfter([{ type: 'createPlan', planId: P, blockId: B, name: 'Força', split: 'ppf', today: TODAY }], NO_PLANS), workoutSessions: [trained('2026-05-01')], equipment: material({ type: 'addGym', gymId: CASA, name: 'Casa' }) }
    expect(describeBackup(data)).toBe('1 plano de treino, 1 treino, 1 local de treino')
  })

  it('counts none in the plural', () => {
    expect(describeBackup(empty)).toBe('0 planos de treino, 0 treinos, 0 locais de treino')
  })
})
