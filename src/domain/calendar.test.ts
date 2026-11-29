import { describe, expect, it } from 'vitest'
import { addMonths, monthOf, monthWeeks, sessionsInMonth } from './calendar.ts'
import { HISTORY, date, session } from './workoutFixtures.ts'

describe('the calendar month', () => {
  it('a date belongs to the month of its first day', () => {
    expect(monthOf(date('2026-11-28'))).toBe('2026-11-01')
    expect(monthOf(date('2026-11-01'))).toBe('2026-11-01')
  })

  it('moves by whole months across years', () => {
    expect(addMonths(monthOf(date('2026-11-15')), 1)).toBe('2026-12-01')
    expect(addMonths(monthOf(date('2026-12-31')), 1)).toBe('2027-01-01')
    expect(addMonths(monthOf(date('2026-01-01')), -1)).toBe('2025-12-01')
    expect(addMonths(monthOf(date('2026-03-20')), -14)).toBe('2025-01-01')
  })

  it('lays the month out in weeks from Monday, with no day of another month', () => {
    const weeks = monthWeeks(monthOf(date('2026-11-28')))
    expect(weeks).toHaveLength(6)
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    expect(weeks[0]).toEqual([null, null, null, null, null, null, '2026-11-01'])
    expect(weeks[1][0]).toBe('2026-11-02')
    expect(weeks[5]).toEqual(['2026-11-30', null, null, null, null, null, null])
    expect(weeks.flat().filter((d) => d !== null)).toHaveLength(30)
  })

  it('a February that starts on a Monday fills four weeks exactly', () => {
    const weeks = monthWeeks(monthOf(date('2027-02-14')))
    expect(weeks).toHaveLength(4)
    expect(weeks[0][0]).toBe('2027-02-01')
    expect(weeks[3][6]).toBe('2027-02-28')
  })

  it('groups the sessions of the month by date, in the order they were logged', () => {
    const sameDay = [...HISTORY, session('s5', '2026-10-03', HISTORY[0].exercises), session('s6', '2026-11-01', HISTORY[0].exercises)]
    const byDate = sessionsInMonth(sameDay, monthOf(date('2026-10-20')))
    expect([...byDate.keys()].sort()).toEqual(['2026-10-01', '2026-10-03', '2026-10-09'])
    expect(byDate.get(date('2026-10-03'))?.map((s) => s.id)).toEqual(['s2', 's5'])
    expect(sessionsInMonth(sameDay, monthOf(date('2026-12-01'))).size).toBe(0)
  })

  it('leaves out a session with no done set', () => {
    const byDate = sessionsInMonth([session('s7', '2026-10-12', []), HISTORY[2]], monthOf(date('2026-10-01')))
    expect(byDate.size).toBe(0)
  })
})
