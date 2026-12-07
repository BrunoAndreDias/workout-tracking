import { describe, expect, it } from 'vitest'
import { expectPresent } from './expectPresent.ts'
import type { CatalogId } from './catalogEntries.ts'
import { blocksOf, daysOf, defaultRole, forSplit, hasSplitDays, isRole, mapDays, splitForDayCount, SPLITS, templateBlock, templateDayNames, withPlan } from './splits.ts'
import { ids, date } from './workoutFixtures.ts'
import { ROLES, SPLIT_IDS } from './workouts.ts'
import type { Split } from './workouts.ts'

const newId = (id: CatalogId) => ids.exercise(`x-${id}`)

describe('Training Splits', () => {
  it('every template exercise appears at most once a day', () => {
    for (const split of Object.values(SPLITS)) {
      for (const day of split.days) {
        const ids = day.slots.map((s) => s.exercise)
        expect(new Set(ids).size).toBe(ids.length)
      }
    }
  })

  it('3 days a block is Push · Pull · Full body, 4 is Upper and Lower twice, and other counts have no split', () => {
    expect(splitForDayCount(3)).toBe('ppf')
    expect(splitForDayCount(4)).toBe('ul')
    expect([1, 2, 5].map(splitForDayCount)).toEqual([null, null, null])
    expect(SPLITS.ppf.days.map((d) => d.name)).toEqual(['Push', 'Pull', 'Full body'])
    expect(SPLITS.ul.days.map((d) => d.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
  })

  it('a template block fills every day, with 3 sets at the role’s rep range, the role’s run of weeks, not light, over 8 weeks', () => {
    const { block, exercises } = expectPresent(templateBlock('ppf', ids.block('b1'), 'Bloco A', date('2026-01-05'), [], newId))
    expect(block.days.map((d) => d.id)).toEqual(['b1-d1', 'b1-d2', 'b1-d3'])
    expect(block.days[0].exercises[0]).toEqual({ exerciseId: 'x-flat-barbell-bench-press', role: 'main', sets: 3, reps: { min: 6, max: 8 } })
    expect(block.days[0].exercises.map((p) => [p.role, block.runs.find((r) => r.exerciseId === p.exerciseId)?.weeks])).toEqual([
      ['main', null],
      ['secondary', 8],
      ['isolation', 8],
      ['isolation', 8],
      ['abs', 8],
    ])
    expect(block.light).toBe(false)
    expect(block.weeks).toBe(8)
    expect(exercises.find((e) => e.id === 'x-pull-ups')?.name).toBe('Pull-Ups')
  })

  it('uses an Exercise the user already has under that name, and adds each new one once across days', () => {
    const mine = { id: ids.exercise('mine'), name: 'flat barbell bench press' }
    const { block, exercises } = expectPresent(templateBlock('ppf', ids.block('b1'), 'Bloco A', date('2026-01-05'), [mine], newId))
    expect(block.days[0].exercises[0].exerciseId).toBe('mine')
    expect(block.days[2].exercises[0].exerciseId).toBe('mine')
    expect(exercises.filter((e) => e.name === 'Bent Over Barbell Rows')).toHaveLength(1)
    expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length)
  })

  it('an Exercise added by hand starts as abs for core work, secondary for a compound and isolation otherwise', () => {
    expect(['Planks', 'Leg Press', 'Hammer Curls', 'Supino'].map(defaultRole)).toEqual(['abs', 'secondary', 'isolation', 'isolation'])
  })

  it.each([
    ['ppf', ['0', '1', '2']],
    ['ul', ['0', '1', '2', '3']],
  ] as const)('mapDays keeps every day of a %s block, in order', (split, names) => {
    const { block } = expectPresent(templateBlock(split, ids.block('b'), 'Bloco A', date('2026-01-05'), [], newId))
    const days = mapDays(block, (d, i) => ({ ...d, name: `${i}` }))
    expect(days).toHaveLength(SPLITS[split].days.length)
    expect(days.map((d) => d.name)).toEqual(names)
  })

  it('a block has its split’s days only with the split’s day count', () => {
    const { block } = expectPresent(templateBlock('ppf', ids.block('b'), 'Bloco A', date('2026-01-05'), [], newId))
    expect(hasSplitDays('ppf', block.days)).toBe(true)
    expect(hasSplitDays('ul', block.days)).toBe(false)
    expect(hasSplitDays('ppf', block.days.slice(0, 2))).toBe(false)
  })

  it('hands every split to the maker as it is, so no split is built as another', () => {
    const asGiven = <S extends Split>(split: S): Split => split
    expect(SPLIT_IDS.map((split) => forSplit(split, asGiven))).toEqual(SPLIT_IDS)
  })

  it('reads a plan’s blocks and days, and maps a plan of either split to one of the same split', () => {
    const { block } = expectPresent(templateBlock('ul', ids.block('b'), 'Bloco A', date('2026-01-05'), [], newId))
    const plan = { id: ids.plan('p'), name: 'Força', split: 'ul' as const, blocks: [block] as const, start: null }
    expect(blocksOf(plan)).toEqual([block])
    expect(daysOf(block).map((d) => d.name)).toEqual(templateDayNames('ul'))
    const renamed = withPlan(plan, (p) => ({ ...p, name: 'Hipertrofia' }))
    expect([renamed.split, renamed.name, renamed.blocks]).toEqual(['ul', 'Hipertrofia', [block]])
  })
})

describe('Roles', () => {
  it('a Role is one of Principal, Secundário, Isolamento and Abs, and nothing else', () => {
    expect(ROLES).toEqual(['main', 'secondary', 'isolation', 'abs'])
    expect(ROLES.every(isRole)).toBe(true)
    for (const v of ['warmup', 'Main', 'constructor', '', null, undefined, 0]) expect(isRole(v)).toBe(false)
  })
})
