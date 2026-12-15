import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import type { EquipmentAction } from '../../equipment/equipmentChange.ts'
import { EQUIPMENT_SCHEMA_VERSION } from '../../equipment/equipmentDocument.ts'
import { CASA, ELASTICOS, material } from '../../equipment/testing.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn } from './pages.ts'
import { saveStore } from '../testing.ts'

const casa = (...actions: EquipmentAction[]) =>
  material(
    { type: 'addGym', gymId: CASA, name: 'Casa' },
    { type: 'toggleHas', gymId: CASA, equipmentId: 'dumbbells' },
    { type: 'toggleHas', gymId: CASA, equipmentId: 'bench' },
    ...actions,
  )

describe('the material store', () => {
  it('saves and reads back Gyms, own material and corrections', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    const state = casa({ type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, { type: 'setNeeds', name: 'Planks', needs: [ELASTICOS] })
    saveStore(page, 'equipment', state)
    expect(JSON.parse(storage.data[STORE_ADDRESS.equipment])).toEqual({
      version: EQUIPMENT_SCHEMA_VERSION,
      custom: [{ id: ELASTICOS, name: 'Elásticos' }],
      gyms: [{ id: CASA, name: 'Casa', has: ['dumbbells', 'bench'] }],
      activeGymId: CASA,
      needs: { planks: [ELASTICOS] },
    })
    expect(page.loadAll().equipment).toEqual(state)
  })
})
