import { describe, expect, it } from 'vitest'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from '../equipmentDocument.ts'
import { CASA } from '../testing.ts'
import { GINASIO } from './equipmentFixtures.ts'

describe('the material document', () => {
  it.each([
    ['material no list holds', { gyms: [{ id: CASA, name: 'Casa', has: ['trampoline'] }] }],
    ['an active Gym that is not there', { activeGymId: GINASIO }],
    ['own material without the mat: prefix', { custom: [{ id: 'elasticos', name: 'Elásticos' }] }],
    ['a correction naming unknown material', { needs: { planks: ['mat:gone'] } }],
  ])('rejects a document with %s', (_, change) => {
    const doc = { version: EQUIPMENT_SCHEMA_VERSION, custom: [], gyms: [{ id: CASA, name: 'Casa', has: [] }], activeGymId: CASA, needs: {} }
    expect(parseEquipment(doc)).not.toBeNull()
    expect(parseEquipment({ ...doc, ...change })).toBeNull()
  })
})
