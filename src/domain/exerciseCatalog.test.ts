import { describe, expect, it } from 'vitest'
import { CATALOG } from './catalogEntries.ts'
import { catalogEntry, pickerList } from './exerciseCatalog.ts'

const names = (list: readonly { name: string }[]) => list.map((e) => e.name)

describe('exercise catalog', () => {
  it('has one entry per id and per name', () => {
    expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length)
    expect(new Set(CATALOG.map((e) => e.name.toLowerCase())).size).toBe(CATALOG.length)
  })

  it('finds an entry by name ignoring case and spaces, and none for a name of the user’s own', () => {
    expect(catalogEntry('  flat barbell BENCH press ')?.id).toBe('flat-barbell-bench-press')
    expect(catalogEntry('Supino')).toBe(undefined)
  })

  it('searches by every word of the query, within a muscle group', () => {
    expect(names(pickerList('lat pull-downs', null, null, 'sameMovement').others)).toEqual(['Lat Pull-Downs'])
    expect(names(pickerList('grip wide pulldown', null, null, 'sameMovement').others)).toEqual(['Wide-Grip Lat Pulldown'])
    expect(names(pickerList('curl', 'hamstrings', null, 'sameMovement').others)).toEqual(['Leg Curls', 'Standing Cable Leg Curls'])
    expect(pickerList('', 'calves', null, 'sameMovement').others.every((e) => e.muscle === 'calves' || e.primary.includes('calves'))).toBe(true)
  })

  it('swapping lists the other exercises of the same movement first, without the one swapped', () => {
    const { angle, same, others } = pickerList('', null, 'Pull-Ups', 'sameMovement')
    expect(angle).toEqual([])
    expect(same.length).toBeGreaterThan(0)
    expect(same.every((e) => e.pattern === 'vertical_pull')).toBe(true)
    expect(names(same)).not.toContain('Pull-Ups')
    expect(others.some((e) => e.pattern === 'vertical_pull')).toBe(false)
    expect(same.length + others.length).toBe(CATALOG.length - 1)
  })

  it('swapping an Exercise of the user’s own has no same-movement list', () => {
    expect(pickerList('', null, 'Supino', 'sameMovement').same).toEqual([])
  })

  it('swapping from the review list lists another angle first: a different movement that shares a body-map Alvo region, then the same movement, then the rest', () => {
    const { angle, same, others } = pickerList('', null, 'Dumbbell Lateral Raises', 'otherAngle')
    expect(names(angle)).toEqual(expect.arrayContaining(['Barbell Upright Rows', 'Dumbbell Upright Rows', 'Machine Upright Rows']))
    expect(angle.every((e) => e.pattern !== 'vertical_push')).toBe(true)
    expect(names(angle)).not.toContain('Cable Lateral Raises')
    expect(names(same)).toContain('Cable Lateral Raises')
    expect(names(others)).not.toContain('Barbell Upright Rows')
    expect(names(others)).toContain('Leg Curls')
    expect(angle.length + same.length + others.length).toBe(CATALOG.length - 1)
  })

  it('the review list keeps today’s order for an Exercise of the user’s own', () => {
    const { angle, same } = pickerList('', null, 'Supino', 'otherAngle')
    expect([angle, same]).toEqual([[], []])
  })
})
