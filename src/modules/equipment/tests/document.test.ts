import { describe, expect, it } from 'vitest'
import { needsOf } from '../equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from '../equipmentDocument.ts'
import { CASA } from '../testing.ts'
import { GINASIO } from './equipmentFixtures.ts'
import { readValue } from '../../../domain/workoutFixtures.ts'

describe('the material document', () => {
  it.each([
    ['material no list holds', { gyms: [{ id: CASA, name: 'Casa', has: ['trampoline'] }] }],
    ['an active Gym that is not there', { activeGymId: GINASIO }],
    ['own material without the mat: prefix', { custom: [{ id: 'elasticos', name: 'Elásticos' }] }],
    ['a correction naming unknown material', { needs: { planks: ['mat:gone'] } }],
    ['two own Materials under one id', { custom: [{ id: 'mat:e', name: 'Elásticos' }, { id: 'mat:e', name: 'Bandas' }] }],
    ['two Locais under one id', { gyms: [{ id: CASA, name: 'Casa', has: [] }, { id: CASA, name: 'Ginásio', has: [] }] }],
    ['a Local listing a Material twice', { gyms: [{ id: CASA, name: 'Casa', has: ['barbell', 'barbell'] }] }],
    ['a correction listing a Material twice', { needs: { planks: ['bench', 'bench'] } }],
    ['an active Local that is not a Local id', { activeGymId: 7 }],
  ])('rejects a document with %s', (_, change) => {
    const doc = { version: EQUIPMENT_SCHEMA_VERSION, custom: [], gyms: [{ id: CASA, name: 'Casa', has: [] }], activeGymId: CASA, needs: {} }
    expect(parseEquipment(doc).kind).toBe('read')
    expect(parseEquipment({ ...doc, ...change })).toMatchObject({ kind: 'refused', rule: expect.any(String) })
  })

  it('reads with no active Local, even when it has Locais', () => {
    const doc = { version: EQUIPMENT_SCHEMA_VERSION, custom: [], gyms: [{ id: CASA, name: 'Casa', has: [] }], activeGymId: null, needs: {} }
    expect(readValue(parseEquipment(doc)).activeGymId).toBeNull()
  })

  it('reads a correction under any case of the Exercise’s name, keeping the one stored as the app writes it when two collide', () => {
    const doc = { version: EQUIPMENT_SCHEMA_VERSION, custom: [], gyms: [], activeGymId: null, needs: { 'Supino Reto': ['bench'], 'Face Pulls': ['barbell'], 'face pulls': ['dumbbells'] } }
    const read = readValue(parseEquipment(doc))
    expect(needsOf(read, 'supino reto')).toEqual(['bench'])
    expect(needsOf(read, 'FACE PULLS')).toEqual(['dumbbells'])
    expect(Object.keys(read.needs)).toEqual(['supino reto', 'face pulls'])
  })
})
