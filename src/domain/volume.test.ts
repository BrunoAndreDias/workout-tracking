import { describe, expect, it } from 'vitest'
import { MUSCLE_GROUPS } from './anatomy.ts'
import type { MuscleGroup } from './anatomy.ts'
import type { MuscleVolume } from './muscles.ts'
import { rankedVolumes, volumeNotes, volumeSummary, volumeZone } from './volume.ts'

const week = (sets: Partial<Record<MuscleGroup, number>>): MuscleVolume[] => MUSCLE_GROUPS.map((muscle) => ({ muscle, sets: sets[muscle] ?? 0, days: [] }))
const names = (ms: readonly MuscleVolume[]) => ms.map((m) => m.muscle)

const TEMPLATE = { chest: 6, back: 12, 'delt-front': 6, 'delt-side': 12, 'delt-rear': 6, quadriceps: 3, hamstrings: 3, biceps: 6, triceps: 6, abs: 6, glutes: 3, calves: 3 }

describe('weekly volume against the reference range', () => {
  it('reads below under 10 sets, within from 10 to 20, above over 20, and nothing at 0', () => {
    expect([0, 0.5, 9.5, 10, 20, 20.5].map(volumeZone)).toEqual([null, 'below', 'below', 'within', 'within', 'above'])
  })

  it('ranks the trained groups by their sets, equal sets in the picker’s order, untrained ones left out', () => {
    expect(names(rankedVolumes(week(TEMPLATE)))).toEqual(['back', 'delt-side', 'chest', 'delt-front', 'delt-rear', 'biceps', 'triceps', 'abs', 'quadriceps', 'hamstrings', 'glutes', 'calves'])
  })

  it('notes the untrained groups, those below and above the range, and a pair 1.5 times apart', () => {
    const notes = volumeNotes(week({ ...TEMPLATE, glutes: 24 }))
    expect(notes.map((n) => (n.kind === 'uneven' ? [n.kind, n.more.muscle, n.less.muscle, n.ratio] : [n.kind, ...names(n.muscles)]))).toEqual([
      ['untrained', 'forearms'],
      ['below', 'chest', 'delt-front', 'delt-rear', 'quadriceps', 'hamstrings', 'biceps', 'triceps', 'abs', 'calves'],
      ['above', 'glutes'],
      ['uneven', 'back', 'chest', 2],
    ])
  })

  it('leaves a pair alone under 1.5 times apart, or when one side is untrained', () => {
    expect(volumeNotes(week({ chest: 10, back: 14, quadriceps: 12, biceps: 10, triceps: 10, 'delt-front': 10, 'delt-side': 10, 'delt-rear': 10, forearms: 10, abs: 10, glutes: 10, calves: 10 }))).toEqual([
      { kind: 'untrained', muscles: [{ muscle: 'hamstrings', sets: 0, days: [] }] },
    ])
  })

  it('has nothing to note when every group is within the range and the pairs are even', () => {
    expect(volumeNotes(week(Object.fromEntries(MUSCLE_GROUPS.map((m) => [m, 12]))))).toEqual([])
  })

  it('counts the groups below and above the range as the list marks them, leaving untrained and within ones out', () => {
    const sets = { ...TEMPLATE, glutes: 24, calves: 0, forearms: 10 }
    const marked = (zone: 'below' | 'above') => rankedVolumes(week(sets)).filter((m) => volumeZone(m.sets) === zone).length
    expect(volumeSummary(week(sets))).toEqual({ below: marked('below'), above: marked('above'), trained: 12 })
    expect(volumeSummary(week(sets))).toEqual({ below: 8, above: 1, trained: 12 })
    expect(volumeSummary(week({}))).toEqual({ below: 0, above: 0, trained: 0 })
  })
})
