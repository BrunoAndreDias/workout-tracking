import { describe, expect, it } from 'vitest'
import { equipmentLabel, freshEquipment, isChanged, isKnownEquipment, missingAt, needsOf, readyFirst } from '../equipment.ts'
import { CATALOG } from '../../../domain/catalogEntries.ts'
import { catalogById } from '../../../domain/exerciseCatalog.ts'
import { SPLITS } from '../../../domain/splits.ts'
import { CASA_FITTED, GINASIO } from './equipmentFixtures.ts'
import { CASA, ELASTICOS, equipmentAfter, material } from '../testing.ts'

describe('material an Exercise needs', () => {
  it('starts from the catalog’s guess, ignoring case, and is nothing for a name of the user’s own', () => {
    const state = freshEquipment()
    expect(needsOf(state, 'flat barbell bench press')).toEqual(['barbell', 'bench', 'rack'])
    expect(needsOf(state, 'Planks')).toEqual([])
    expect(needsOf(state, 'Supino')).toEqual([])
    expect(CATALOG.every((e) => needsOf(state, e.name).every((id) => isKnownEquipment(state.custom, id)))).toBe(true)
  })

  it('names the exact cable attachment of every cable Exercise, and never an attachment without the cable', () => {
    const state = freshEquipment()
    const attachments = ['cable-ez-bar', 'cable-rope', 'cable-v-handle', 'cable-straight-bar', 'cable-lat-bar', 'cable-single-handle', 'cable-ankle-strap']
    const cableOnly = ['Cable Pull-Throughs', 'Cable Crossovers/Cable Flyes', 'Cable Curls', 'Cable Press-Downs'].map((name) => needsOf(state, name))
    expect(cableOnly).toEqual([['cable', 'cable-rope'], ['cable', 'cable-single-handle'], ['cable', 'cable-straight-bar'], ['cable', 'cable-straight-bar']])
    expect(needsOf(state, 'Cable Glute Kickbacks')).toEqual(['cable', 'cable-ankle-strap'])
    for (const { name } of CATALOG) {
      const needs = needsOf(state, name)
      expect(needs.includes('cable') || !needs.some((id) => attachments.includes(id)), name).toBe(true)
      if (needs.includes('cable')) expect(needs.some((id) => attachments.includes(id)), name).toBe(true)
    }
  })

  it('needs the cable plus its own EZ-bar or rope for the two triceps pushdowns', () => {
    const state = freshEquipment()
    expect(needsOf(state, 'EZ-Bar Triceps Pushdown')).toEqual(['cable', 'cable-ez-bar'])
    expect(needsOf(state, 'Rope Triceps Pushdown')).toEqual(['cable', 'cable-rope'])
    expect(equipmentLabel(state, 'cable-ez-bar')).toBe('Barra EZ da polia')
    expect(equipmentLabel(state, 'cable-rope')).toBe('Corda da polia')
  })

  it('ships a V-handle for the cable as Material', () => {
    const state = freshEquipment()
    expect(isKnownEquipment(state.custom, 'cable-v-handle')).toBe(true)
    expect(equipmentLabel(state, 'cable-v-handle')).toBe('Pega em V da polia')
  })

  it('takes the user’s correction, even to nothing, and Repor goes back to the guess', () => {
    const corrected = material({ type: 'setNeeds', name: 'Hanging Leg Raises', needs: [] })
    expect(needsOf(corrected, 'Hanging Leg Raises')).toEqual([])
    expect(isChanged(corrected, 'hanging leg raises')).toBe(true)
    const reset = equipmentAfter(corrected, { type: 'resetNeeds', name: 'Hanging Leg Raises' })
    expect(needsOf(reset, 'Hanging Leg Raises')).toEqual(['pull-up-bar'])
    expect(isChanged(reset, 'Hanging Leg Raises')).toBe(false)
  })

  it('is no correction once edited back to the guess, in any order', () => {
    const state = material({ type: 'setNeeds', name: 'Flat Barbell Bench Press', needs: ['barbell', 'bench'] }, { type: 'setNeeds', name: 'Flat Barbell Bench Press', needs: ['rack', 'barbell', 'bench'] })
    expect(isChanged(state, 'Flat Barbell Bench Press')).toBe(false)
  })
})

describe('what the active Gym lacks', () => {
  it('judges nothing with no Gym', () => {
    expect(missingAt(freshEquipment(), 'Flat Barbell Bench Press')).toEqual([])
  })

  it('lists the needed material the active Gym does not have', () => {
    const state = CASA_FITTED()
    expect(missingAt(state, 'Flat Dumbbell Bench Press')).toEqual([])
    expect(missingAt(state, 'Flat Barbell Bench Press')).toEqual(['barbell', 'rack'])
    expect(missingAt(state, 'Push-Ups')).toEqual([])
  })

  it('follows the Gym the user switches to', () => {
    const state = CASA_FITTED({ type: 'addGym', gymId: GINASIO, name: 'Ginásio' }, { type: 'setAllHas', gymId: GINASIO })
    expect(state.activeGymId).toBe(GINASIO)
    expect(missingAt(state, 'Flat Barbell Bench Press')).toEqual([])
    expect(missingAt(equipmentAfter(state, { type: 'setActiveGym', gymId: CASA }), 'Flat Barbell Bench Press')).toEqual(['barbell', 'rack'])
  })

  it('puts what the Gym can do first and keeps each group’s order', () => {
    const names = ['Flat Barbell Bench Press', 'Flat Dumbbell Bench Press', 'Barbell Squats', 'Push-Ups']
    expect(readyFirst(CASA_FITTED(), names, (n) => n)).toEqual(['Flat Dumbbell Bench Press', 'Push-Ups', 'Flat Barbell Bench Press', 'Barbell Squats'])
    expect(readyFirst(freshEquipment(), names, (n) => n)).toEqual(names)
  })

  it('finds nothing missing for the 4-day template at a home with both benches and no machines', () => {
    const home = (['barbell', 'adjustable-bench', 'rack', 'cable', 'cable-rope', 'cable-straight-bar', 'cable-v-handle', 'pull-up-bar', 'box'] as const).map((equipmentId) => ({ type: 'toggleHas', gymId: CASA, equipmentId }) as const)
    const state = CASA_FITTED(...home)
    const names = SPLITS.ul.days.flatMap((d) => d.slots.map((slot) => catalogById(slot.exercise).name))
    expect(names.filter((name) => missingAt(state, name).length > 0)).toEqual([])
  })
})

describe('Gyms', () => {
  it('a removed active Gym hands over to another, and to none after the last', () => {
    const two = CASA_FITTED({ type: 'addGym', gymId: GINASIO, name: 'Ginásio' })
    const one = equipmentAfter(two, { type: 'removeGym', gymId: GINASIO })
    expect(one.activeGymId).toBe(CASA)
    expect(equipmentAfter(one, { type: 'removeGym', gymId: CASA }).activeGymId).toBeNull()
  })

  it('marks every material, the user’s own too, and clears it', () => {
    const all = CASA_FITTED({ type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, { type: 'setAllHas', gymId: CASA })
    expect(all.gyms[0].has).toContain(ELASTICOS)
    expect(all.gyms[0].has).toContain('leg-press')
    expect(equipmentAfter(all, { type: 'clearHas', gymId: CASA }).gyms[0].has).toEqual([])
  })
})

describe('the user’s own material', () => {
  it('keeps its name trimmed, and renamed', () => {
    const added = material({ type: 'addCustom', id: ELASTICOS, name: ' Elásticos ' })
    expect(equipmentLabel(added, ELASTICOS)).toBe('Elásticos')
    expect(equipmentLabel(equipmentAfter(added, { type: 'renameCustom', id: ELASTICOS, name: 'Bandas' }), ELASTICOS)).toBe('Bandas')
  })

  it('removed, leaves every Gym and every Exercise', () => {
    const state = CASA_FITTED(
      { type: 'addCustom', id: ELASTICOS, name: 'Elásticos' },
      { type: 'toggleHas', gymId: CASA, equipmentId: ELASTICOS },
      { type: 'setNeeds', name: 'Face Pulls', needs: [ELASTICOS] },
      { type: 'removeCustom', id: ELASTICOS },
    )
    expect(state.custom).toEqual([])
    expect(state.gyms[0].has).toEqual(['dumbbells', 'bench'])
    expect(needsOf(state, 'Face Pulls')).toEqual([])
    expect(() => equipmentLabel(state, ELASTICOS)).toThrow(`Unknown Material ${ELASTICOS}`)
  })

  it('removed, keeps each Gym that did not have it as the same object', () => {
    const before = material(
      { type: 'addGym', gymId: CASA, name: 'Casa' },
      { type: 'toggleHas', gymId: CASA, equipmentId: 'bench' },
      { type: 'addGym', gymId: GINASIO, name: 'Ginásio' },
      { type: 'addCustom', id: ELASTICOS, name: 'Elásticos' },
      { type: 'toggleHas', gymId: GINASIO, equipmentId: ELASTICOS },
      { type: 'setNeeds', name: 'Supino', needs: ['bench'] },
    )
    const after = equipmentAfter(before, { type: 'removeCustom', id: ELASTICOS })
    expect(after.gyms[0]).toBe(before.gyms[0])
    expect(after.gyms[1]).not.toBe(before.gyms[1])
    expect(after.needs).toBe(before.needs)
    const bareCustom = material({ type: 'addGym', gymId: CASA, name: 'Casa' }, { type: 'addCustom', id: ELASTICOS, name: 'Elásticos' })
    expect(equipmentAfter(bareCustom, { type: 'removeCustom', id: ELASTICOS }).gyms).toBe(bareCustom.gyms)
  })
})
