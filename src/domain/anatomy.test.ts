import { describe, expect, it } from 'vitest'
import { activationByName, catalogMuscle, mainSide, MUSCLE_GROUP_LABEL, REGIONS, workedOn, workedRegions } from './anatomy.ts'
import { CATALOG } from './catalogEntries.ts'
import { expectPresent } from './expectPresent.ts'

describe('what each catalog Exercise works', () => {
  it('targets a region of every primary muscle group, and never lists a region as both target and assist', () => {
    for (const entry of CATALOG) {
      const { target, assist } = expectPresent(activationByName(entry.name))
      const groups = new Set(target.flatMap((r) => REGIONS[r].group ?? []).map(catalogMuscle))
      for (const m of entry.primary) expect(groups.has(m), `${entry.name} targets ${m}`).toBe(true)
      expect(target.filter((r) => assist.includes(r)), entry.name).toEqual([])
    }
  })

  it('tells a lateral raise from a rear delt fly, and an incline press from a flat one', () => {
    const regions = (name: string) => workedRegions(expectPresent(activationByName(name))).map((w) => `${w.region}:${w.involvement}`)
    expect(regions('Dumbbell Lateral Raises')).toEqual(['delt-side:target', 'traps:assist'])
    expect(regions('Dumbbell Rear Delt Flyes')).toEqual(['delt-rear:target', 'upper-back:assist'])
    expect(regions('Incline Barbell Bench Press')[0]).toBe('chest-upper:target')
    expect(regions('flat barbell bench press')[0]).toBe('chest:target')
  })

  it('shows the figure of the side the target is on', () => {
    expect(mainSide(expectPresent(activationByName('Pull-Ups')))).toBe('back')
    expect(mainSide(expectPresent(activationByName('Leg Extensions')))).toBe('front')
  })

  it('splits what it works between the front and back figures, the side delt and traps on both', () => {
    const row = expectPresent(activationByName('Barbell Upright Rows'))
    const on = (side: 'front' | 'back') => workedOn(row, side).map((w) => w.region)
    expect(on('front')).toEqual(['traps', 'delt-side', 'delt-front', 'biceps'])
    expect(on('back')).toEqual(['traps', 'delt-side'])
  })

  it('has nothing for an Exercise of the user’s own', () => {
    expect(activationByName('Supino')).toBe(undefined)
  })
})

describe('the body map’s names', () => {
  it.each(['delt-front', 'delt-side', 'delt-rear', 'chest', 'biceps', 'triceps', 'forearms', 'abs', 'glutes', 'quads', 'hamstrings', 'calves'] as const)('calls the %s region by the name of the muscle group it counts for', (region) => {
    const { group, label } = REGIONS[region]
    expect(group).not.toBeNull()
    expect(label).toBe(group && MUSCLE_GROUP_LABEL[group])
  })

  it('counts each delt head as a muscle group of its own, and the lower back and adductors as none', () => {
    expect([REGIONS['delt-front'].group, REGIONS['delt-side'].group, REGIONS['delt-rear'].group]).toEqual(['delt-front', 'delt-side', 'delt-rear'])
    expect([REGIONS['lower-back'].group, REGIONS.adductors.group]).toEqual([null, null])
  })

  it('calls the hamstrings Posteriores on the body map, as in the Exercise catalog', () => {
    expect(REGIONS.hamstrings.label).toBe('Posteriores')
  })
})
