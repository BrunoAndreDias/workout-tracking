import { describe, expect, it } from 'vitest'
import { freshEquipment } from '../equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from '../equipmentDocument.ts'
import { material, materialId } from '../testing.ts'
import { readValue } from '../../../domain/workoutFixtures.ts'

const equipment = (custom: string[], gyms: string[]) => ({
  version: EQUIPMENT_SCHEMA_VERSION,
  custom: custom.map((name, i) => ({ id: `mat:m${i + 1}`, name })),
  gyms: gyms.map((name, i) => ({ id: `g${i + 1}`, name, has: [] })),
  activeGymId: null,
  needs: {},
})

describe('a stored Material or Local name', () => {
  it('reads own Material trimmed, blank as `Material <n>`, and a clash with built-in or earlier Material with a suffix', () => {
    expect(readValue(parseEquipment(equipment([' ', ' Elásticos ', 'barra', 'elásticos'], []))).custom.map((c) => c.name)).toEqual(['Material 1', 'Elásticos', 'barra (2)', 'elásticos (2)'])
  })

  it('reads a Local trimmed and blank as `Local <n>`, and leaves two Locals one name, as the reducer does', () => {
    expect(readValue(parseEquipment(equipment([], [' Casa ', '', 'casa', 'Local 2']))).gyms.map((g) => g.name)).toEqual(['Casa', 'Local 3', 'casa', 'Local 2'])
  })
})

describe('a Material id', () => {
  it('is `mat:` and more, so a fixture cannot hold one the app could not', () => {
    expect(() => materialId('elasticos')).toThrow()
    expect(() => materialId('mat:')).toThrow()
  })
})

describe('the store and the change agree', () => {
  it('the store reads a Material name the way the change keeps it', () => {
    const typed = ' Elásticos  '
    const own = material({ type: 'addCustom', id: materialId('mat:e'), name: typed }).custom[0].name
    expect(readValue(parseEquipment({ ...freshEquipment(), version: EQUIPMENT_SCHEMA_VERSION, custom: [{ id: 'mat:e', name: typed }] })).custom[0].name).toBe(own)
  })
})
