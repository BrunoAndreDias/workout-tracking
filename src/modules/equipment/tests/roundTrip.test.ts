import { describe, expect, it } from 'vitest'
import { freshEquipment } from '../equipment.ts'
import type { EquipmentState } from '../equipment.ts'
import { changeEquipment } from '../equipmentChange.ts'
import type { EquipmentAction } from '../equipmentChange.ts'
import { EQUIPMENT_SCHEMA_VERSION, equipmentToDoc, parseEquipment } from '../equipmentDocument.ts'
import { CASA, ELASTICOS, materialId } from '../testing.ts'
import { CASA_FITTED, GINASIO } from './equipmentFixtures.ts'
import { readValue } from '../../../domain/workoutFixtures.ts'

const readBack = (state: EquipmentState) => readValue(parseEquipment(JSON.parse(JSON.stringify({ version: EQUIPMENT_SCHEMA_VERSION, ...equipmentToDoc(state) }))))

const BANDAS = materialId('mat:bandas')
const UNKNOWN = materialId('mat:nada')

const rich = CASA_FITTED(
  { type: 'addCustom', id: ELASTICOS, name: 'Elásticos' },
  { type: 'addGym', gymId: GINASIO, name: 'Ginásio' },
  { type: 'setAllHas', gymId: GINASIO },
  { type: 'setActiveGym', gymId: CASA },
  { type: 'setNeeds', name: 'Face Pulls', needs: [ELASTICOS, 'cable'] },
  { type: 'setNeeds', name: 'Hanging Leg Raises', needs: [] },
)

const changes = {
  addGym: [
    { type: 'addGym', gymId: GINASIO, name: ' Ginásio ' },
    { type: 'addGym', gymId: CASA, name: 'Outra' },
    { type: 'addGym', gymId: GINASIO, name: ' ' },
  ],
  renameGym: [
    { type: 'renameGym', gymId: CASA, name: ' Casa nova ' },
    { type: 'renameGym', gymId: CASA, name: '' },
  ],
  removeGym: [
    { type: 'removeGym', gymId: CASA },
    { type: 'removeGym', gymId: GINASIO },
  ],
  setActiveGym: [
    { type: 'setActiveGym', gymId: GINASIO },
    { type: 'setActiveGym', gymId: CASA },
  ],
  toggleHas: [
    { type: 'toggleHas', gymId: CASA, equipmentId: 'barbell' },
    { type: 'toggleHas', gymId: CASA, equipmentId: ELASTICOS },
    { type: 'toggleHas', gymId: CASA, equipmentId: UNKNOWN },
  ],
  setAllHas: [{ type: 'setAllHas', gymId: CASA }],
  clearHas: [{ type: 'clearHas', gymId: GINASIO }],
  addCustom: [
    { type: 'addCustom', id: BANDAS, name: ' Bandas ' },
    { type: 'addCustom', id: BANDAS, name: 'barra' },
    { type: 'addCustom', id: BANDAS, name: 'ELÁSTICOS' },
    { type: 'addCustom', id: ELASTICOS, name: 'Corda' },
  ],
  renameCustom: [
    { type: 'renameCustom', id: ELASTICOS, name: 'Bandas' },
    { type: 'renameCustom', id: ELASTICOS, name: 'Halteres' },
  ],
  removeCustom: [{ type: 'removeCustom', id: ELASTICOS }],
  setNeeds: [
    { type: 'setNeeds', name: 'Planks', needs: ['bench', 'bench'] },
    { type: 'setNeeds', name: 'Flat Barbell Bench Press', needs: ['rack', 'bench', 'barbell'] },
    { type: 'setNeeds', name: 'Supino', needs: [ELASTICOS] },
    { type: 'setNeeds', name: 'Supino', needs: [UNKNOWN] },
  ],
  resetNeeds: [{ type: 'resetNeeds', name: 'face pulls' }],
  replaceHas: [
    { type: 'replaceHas', gymId: CASA, createAs: null, custom: [{ id: BANDAS, name: 'Bandas' }], has: ['barbell', BANDAS] },
    { type: 'replaceHas', gymId: CASA, createAs: null, custom: [{ id: BANDAS, name: 'barra' }], has: [BANDAS] },
    { type: 'replaceHas', gymId: CASA, createAs: null, custom: [{ id: ELASTICOS, name: 'Corda' }], has: [] },
    { type: 'replaceHas', gymId: CASA, createAs: null, custom: [], has: ['barbell', 'barbell'] },
    { type: 'replaceHas', gymId: CASA, createAs: null, custom: [], has: [UNKNOWN] },
    { type: 'replaceHas', gymId: GINASIO, createAs: ' Ginásio ', custom: [], has: ['cable'] },
    { type: 'replaceHas', gymId: GINASIO, createAs: ' ', custom: [], has: [] },
    { type: 'replaceHas', gymId: CASA, createAs: 'Outra', custom: [], has: [] },
  ],
} satisfies { [T in EquipmentAction['type']]: Extract<EquipmentAction, { type: T }>[] }

const everyChange: EquipmentAction[] = Object.values(changes).flat()

describe('a Material change and the Material document', () => {
  it('reads back every fixture as it is', () => {
    for (const state of [freshEquipment(), CASA_FITTED(), rich]) expect(readBack(state)).toEqual(state)
  })

  it.each([
    ['no Material of the user’s own and no Local', freshEquipment()],
    ['one Local', CASA_FITTED()],
    ['two Locais, own Material and corrections', rich],
  ])('every kind of change to %s is either refused or reads back as it is', (_, state: EquipmentState) => {
    let accepted = 0
    for (const change of everyChange) {
      const result = changeEquipment(state, change)
      if (result.kind !== 'accepted') continue
      accepted++
      expect(readBack(result.state), change.type).toEqual(result.state)
    }
    expect(accepted).toBeGreaterThan(0)
  })

  it('reads back a run of changes as it is after each one', () => {
    let state = rich
    for (const change of everyChange) {
      const next = changeEquipment(state, change)
      if (next.kind === 'accepted') state = next.state
      expect(readBack(state), change.type).toEqual(state)
    }
  })

  it('leaves the state as it was when a change is refused', () => {
    const before = structuredClone(rich)
    for (const change of everyChange) changeEquipment(rich, change)
    expect(rich).toEqual(before)
  })
})
