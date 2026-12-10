import { describe, expect, it } from 'vitest'
import { changeEquipment } from './equipment.ts'
import type { EquipmentAction, EquipmentState } from './equipment.ts'
import { CASA, ELASTICOS, ids, material } from './workoutFixtures.ts'

const UNKNOWN = ids.material('mat:nada')
const GINASIO = ids.gym('gym-ginasio')
const state = material({ type: 'addGym', gymId: CASA, name: 'Casa' }, { type: 'addCustom', id: ELASTICOS, name: 'Elásticos' })

function expectRefused(action: EquipmentAction, rule: string, from: EquipmentState = state) {
  expect(changeEquipment(from, action)).toEqual({ kind: 'refused', reason: { change: action.type, rule } })
}

describe('a Material or Local change says why it is refused', () => {
  it('a Local takes built-in and own material', () => {
    const has = (action: EquipmentAction) => {
      const next = changeEquipment(state, action)
      return next.kind === 'accepted' ? next.state.gyms[0].has : next.kind
    }
    expect([has({ type: 'toggleHas', gymId: CASA, equipmentId: 'barbell' }), has({ type: 'toggleHas', gymId: CASA, equipmentId: ELASTICOS })]).toEqual([['barbell'], [ELASTICOS]])
  })

  it('material that is neither built in nor the user’s own', () => {
    expectRefused({ type: 'toggleHas', gymId: CASA, equipmentId: UNKNOWN }, 'material is built in or the user’s own')
    expectRefused({ type: 'setNeeds', name: 'Supino', needs: ['barbell', UNKNOWN] }, 'material is built in or the user’s own')
  })

  it('a new Material or Local under an id already taken', () => {
    expectRefused({ type: 'addCustom', id: ELASTICOS, name: 'Bandas' }, 'a new id is not taken')
    expectRefused({ type: 'addGym', gymId: CASA, name: 'Ginásio' }, 'a new id is not taken')
  })

  it('a blank Material or Local name', () => {
    expectRefused({ type: 'addGym', gymId: GINASIO, name: '  ' }, 'names are not blank')
    expectRefused({ type: 'renameGym', gymId: CASA, name: '' }, 'names are not blank')
    expectRefused({ type: 'addCustom', id: UNKNOWN, name: ' \t' }, 'names are not blank')
    expectRefused({ type: 'renameCustom', id: ELASTICOS, name: '' }, 'names are not blank')
  })

  it('a Material named like another, built in or own, ignoring case', () => {
    expectRefused({ type: 'addCustom', id: UNKNOWN, name: 'halteres' }, 'Material names are unique, ignoring case')
    expectRefused({ type: 'addCustom', id: UNKNOWN, name: ' ELÁSTICOS ' }, 'Material names are unique, ignoring case')
    expectRefused({ type: 'renameCustom', id: ELASTICOS, name: 'Barra' }, 'Material names are unique, ignoring case')
  })

  it('a Local named like another is accepted, since Locais may share a name', () => {
    expect(changeEquipment(state, { type: 'addGym', gymId: GINASIO, name: 'casa' }).kind).toBe('accepted')
  })

  it('switching to a Local that is not there', () => {
    expectRefused({ type: 'setActiveGym', gymId: GINASIO }, 'the active Local exists')
  })

  it('a change that leaves everything as it was is unchanged, not refused', () => {
    expect(changeEquipment(state, { type: 'resetNeeds', name: 'Supino' })).toEqual({ kind: 'unchanged' })
    expect(changeEquipment(state, { type: 'setActiveGym', gymId: CASA })).toEqual({ kind: 'unchanged' })
    expect(changeEquipment(state, { type: 'renameCustom', id: ELASTICOS, name: ' Elásticos ' })).toEqual({ kind: 'unchanged' })
  })
})
