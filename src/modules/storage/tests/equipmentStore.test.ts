import { describe, expect, it } from 'vitest'
import type { EquipmentAction } from '../../../domain/equipment.ts'
import { CASA, ELASTICOS, material } from '../../../domain/workoutFixtures.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { createStorageSession, STORES } from '../session.ts'

const casa = (...actions: EquipmentAction[]) =>
  material(
    { type: 'addGym', gymId: CASA, name: 'Casa' },
    { type: 'toggleHas', gymId: CASA, equipmentId: 'dumbbells' },
    { type: 'toggleHas', gymId: CASA, equipmentId: 'bench' },
    ...actions,
  )

describe('the material store', () => {
  it('saves and reads back Gyms, own material and corrections', () => {
    const page = createStorageSession()
    const storage = memoryStorage()
    const state = casa({ type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, { type: 'setNeeds', name: 'Planks', needs: [ELASTICOS] })
    page.saveStore(STORES.equipment, state, storage)
    expect(JSON.parse(storage.data[STORE_ADDRESS.equipment])).toEqual({
      version: 1,
      custom: [{ id: ELASTICOS, name: 'Elásticos' }],
      gyms: [{ id: CASA, name: 'Casa', has: ['dumbbells', 'bench'] }],
      activeGymId: CASA,
      needs: { planks: [ELASTICOS] },
    })
    expect(page.loadStore(STORES.equipment, storage)).toEqual(state)
  })
})
