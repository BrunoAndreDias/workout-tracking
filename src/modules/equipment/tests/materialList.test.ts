import { describe, expect, it } from 'vitest'
import { activeGym, allEquipment } from '../equipment.ts'
import { changeEquipment } from '../equipmentChange.ts'
import type { EquipmentState } from '../equipment.ts'
import type { EquipmentAction } from '../equipmentChange.ts'
import { listedNames, materialListText, reviewMaterialList } from '../materialList.ts'
import type { MaterialListReview } from '../materialList.ts'
import { CASA, ELASTICOS, equipmentAfter, material, materialId } from '../testing.ts'
import { CASA_FITTED, GINASIO } from './equipmentFixtures.ts'

let minted = 0
const ids = () => ({ gymId: GINASIO, materialId: () => materialId(`mat:novo-${++minted}`) })

function reviewed(state: EquipmentState, text: string): MaterialListReview {
  const review = reviewMaterialList(state, text, ids())
  if (!review.ok) throw new Error(review.error)
  return review.value
}

function actionOf(state: EquipmentState, text: string): EquipmentAction {
  const { action } = reviewed(state, text)
  if (!action) throw new Error('the list changes nothing')
  return action
}

function replaced(state: EquipmentState, text: string): EquipmentState {
  const { action } = reviewed(state, text)
  if (!action) return state
  return equipmentAfter(state, action)
}

const hasLabels = (state: EquipmentState) => {
  const has = activeGym(state)?.has ?? []
  return allEquipment(state).filter((e) => has.includes(e.id)).map((e) => e.label)
}

describe('reading a pasted list', () => {
  it('trims, skips blank lines, drops bullets and counts a repeat once, ignoring case', () => {
    expect(listedNames('  Barra \n\n- Halteres\n• Banco plano\r\nbarra\n-\n•\n  \nHALTERES')).toEqual(['Barra', 'Halteres', 'Banco plano'])
  })

  it('keeps a dash that is part of a name', () => {
    expect(listedNames('Pesos-livres\n-Barra')).toEqual(['Pesos-livres', '-Barra'])
  })
})

describe('reviewing a list against the active Local', () => {
  it('refuses a list with no names and changes nothing', () => {
    const result = reviewMaterialList(CASA_FITTED(), ' \n- \n• ', ids())
    expect(result).toEqual({ ok: false, error: 'A lista não tem nenhum nome.' })
  })

  it('says what is added, what is removed and what is new, matching names ignoring case', () => {
    const state = CASA_FITTED({ type: 'addCustom', id: ELASTICOS, name: 'Elásticos' })
    const review = reviewed(state, 'halteres\n- elásticos\nPolia\nTRX')
    expect(review.added).toEqual(['Elásticos', 'Polia', 'TRX'])
    expect(review.removed).toEqual(['Banco plano'])
    expect(review.novel).toEqual(['TRX'])
  })

  it('has nothing to change when the list is what the Local has, in any order', () => {
    const state = CASA_FITTED()
    expect(reviewed(state, 'Banco plano\nHalteres').action).toBeNull()
  })

  it('exporting then importing the same list changes nothing', () => {
    const state = CASA_FITTED({ type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, { type: 'toggleHas', gymId: CASA, equipmentId: ELASTICOS }, { type: 'toggleHas', gymId: CASA, equipmentId: 'barbell' })
    expect(materialListText(state)).toBe('Barra\nHalteres\nBanco plano\nElásticos')
    expect(reviewed(state, materialListText(state)).action).toBeNull()
    expect(reviewed(state, materialListText(state)).added).toEqual([])
  })
})

describe('replacing the active Local’s Material with a list', () => {
  it('leaves the Local with exactly the list', () => {
    const next = replaced(CASA_FITTED(), 'Barra\nPolia')
    expect(hasLabels(next)).toEqual(['Barra', 'Polia'])
  })

  it('adds new names as own Material in the same change, and keeps own Material that leaves the Local', () => {
    const state = CASA_FITTED({ type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, { type: 'toggleHas', gymId: CASA, equipmentId: ELASTICOS })
    const next = replaced(state, 'Barra\nTRX')
    expect(hasLabels(next)).toEqual(['Barra', 'TRX'])
    expect(next.custom.map((c) => c.name)).toEqual(['Elásticos', 'TRX'])
  })

  it('is one accepted change, so it never loads as something the reader refuses', () => {
    expect(changeEquipment(CASA_FITTED(), actionOf(CASA_FITTED(), 'TRX\ntrx\nBarra')).kind).toBe('accepted')
  })

  it('leaves other Locais and the corrections as they were', () => {
    const state = equipmentAfter(CASA_FITTED(), { type: 'addGym', gymId: GINASIO, name: 'Ginásio' }, { type: 'setAllHas', gymId: GINASIO }, { type: 'setActiveGym', gymId: CASA }, { type: 'setNeeds', name: 'Supino', needs: ['cable'] })
    const next = replaced(state, 'Polia')
    expect(next.gyms[1]).toBe(state.gyms[1])
    expect(next.needs).toBe(state.needs)
    expect(next.activeGymId).toBe(CASA)
  })

  it('creates Casa, makes it active and fills it when there is no Local', () => {
    const next = equipmentAfter(material(), actionOf(material(), 'Barra\nElástico'))
    expect(next.gyms.map((g) => g.name)).toEqual(['Casa'])
    expect(next.activeGymId).toBe(GINASIO)
    expect(hasLabels(next)).toEqual(['Barra', 'Elástico'])
  })

  it('refuses a new Local whose id is taken, and a new Material under a taken id', () => {
    const state = CASA_FITTED()
    expect(changeEquipment(material(), { type: 'replaceHas', gymId: GINASIO, createAs: 'Casa', custom: [], has: [] }).kind).toBe('accepted')
    expect(changeEquipment(state, { type: 'replaceHas', gymId: CASA, createAs: 'Casa', custom: [], has: [] }).kind).toBe('refused')
    expect(changeEquipment(state, { type: 'replaceHas', gymId: CASA, createAs: null, custom: [{ id: ELASTICOS, name: 'A' }, { id: ELASTICOS, name: 'B' }], has: [] }).kind).toBe('refused')
    expect(changeEquipment(state, { type: 'replaceHas', gymId: GINASIO, createAs: null, custom: [], has: [] }).kind).toBe('refused')
  })
})
