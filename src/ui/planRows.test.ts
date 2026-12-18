import { describe, expect, it } from 'vitest'
import { addDays } from '../domain/dates.ts'
import { block, cycle, date, ids, planned, SQUAT, SUPINO, trained } from '../domain/workoutFixtures.ts'
import type { BlockOf } from '../domain/workouts.ts'
import { blockState } from '../modules/block-state/index.ts'
import { blockRowMeta, muscleSummaryText } from './planRows.ts'

const MONDAY = date('2026-10-05')
const DAYS: BlockOf<'ulf'>['days'] = [
  { id: ids.day('a1'), name: 'a1', exercises: [planned(SQUAT, 'main'), planned(SUPINO, 'main')] },
  { id: ids.day('a2'), name: 'a2', exercises: [] },
  { id: ids.day('a3'), name: 'a3', exercises: [] },
]
const twelve = (lightEvery: number | null): BlockOf<'ulf'> => ({ ...block('A', 12, DAYS), lightEvery })

function metaInWeek(lightEvery: number | null, week: number): string {
  const plan = cycle(MONDAY, [twelve(lightEvery)], 'A')
  const sessions = Array.from({ length: week - 1 }, (_, i) => trained(addDays(MONDAY, i * 7), null))
  return blockRowMeta(blockState(plan, sessions, addDays(MONDAY, (week - 1) * 7)))
}

describe('the block row of the Plano de treino tab on phones', () => {
  it('names the week of the block and the light week that is coming up', () => {
    expect(metaInWeek(4, 10)).toBe('Semana 10 de 12 · semana leve na 12')
    expect(metaInWeek(4, 1)).toBe('Semana 1 de 12 · semana leve na 4')
  })

  it('says so when this week is the light one', () => {
    expect(metaInWeek(4, 8)).toBe('Semana 8 de 12 · semana leve')
  })

  it('says nothing about light weeks when the block has none ahead', () => {
    expect(metaInWeek(null, 10)).toBe('Semana 10 de 12')
    expect(metaInWeek(6, 12)).toBe('Semana 12 de 12 · semana leve')
    expect(metaInWeek(5, 11)).toBe('Semana 11 de 12')
  })

  it('counts the weeks of a block that has not started', () => {
    expect(blockRowMeta(blockState(cycle(null, [twelve(4)], 'A'), [], MONDAY))).toBe('12 semanas')
  })
})

describe('the muscles row', () => {
  it('names the groups below the zone and above it, or says all are within', () => {
    expect(muscleSummaryText({ below: 3, above: 1, trained: 12 })).toBe('3 abaixo da zona · 1 acima')
    expect(muscleSummaryText({ below: 2, above: 0, trained: 12 })).toBe('2 abaixo da zona')
    expect(muscleSummaryText({ below: 0, above: 1, trained: 12 })).toBe('1 acima da zona')
    expect(muscleSummaryText({ below: 0, above: 0, trained: 12 })).toBe('Tudo na zona')
  })

  it('does not call an empty plan on target', () => {
    expect(muscleSummaryText({ below: 0, above: 0, trained: 0 })).toBe('Sem séries no plano')
  })
})
