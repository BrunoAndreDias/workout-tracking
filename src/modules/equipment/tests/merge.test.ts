import { describe, expect, it } from 'vitest'
import { needsOf } from '../equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from '../equipmentDocument.ts'
import { mergeEquipment } from '../equipmentMerge.ts'
import { CASA, ELASTICOS, material, materialId } from '../testing.ts'
import { CASA_FITTED, GINASIO } from './equipmentFixtures.ts'

describe('a Backup’s material merged in', () => {
  it('is the material of the same name here, ignoring case, in its Locais and corrections too', () => {
    const bandas = materialId('mat:bandas')
    const pesos = materialId('mat:pesos')
    const here = CASA_FITTED({ type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, { type: 'setNeeds', name: 'Face Pulls', needs: [ELASTICOS] })
    const file = material(
      { type: 'addCustom', id: bandas, name: 'ELÁSTICOS' },
      { type: 'addCustom', id: pesos, name: 'Pesos' },
      { type: 'addGym', gymId: GINASIO, name: 'Ginásio' },
      { type: 'toggleHas', gymId: GINASIO, equipmentId: bandas },
      { type: 'toggleHas', gymId: GINASIO, equipmentId: pesos },
      { type: 'setNeeds', name: 'Face Pulls', needs: [] },
      { type: 'setNeeds', name: 'Band Pull-Aparts', needs: [bandas, pesos] },
    )
    const merged = mergeEquipment(here, file)
    expect(merged.custom).toEqual([{ id: ELASTICOS, name: 'Elásticos' }, { id: pesos, name: 'Pesos' }])
    expect(merged.gyms.find((g) => g.id === GINASIO)?.has).toEqual([ELASTICOS, pesos])
    expect(needsOf(merged, 'Face Pulls')).toEqual([ELASTICOS])
    expect(needsOf(merged, 'Band Pull-Aparts')).toEqual([ELASTICOS, pesos])
    expect(parseEquipment({ version: EQUIPMENT_SCHEMA_VERSION, ...merged })).toEqual(merged)
  })

  it('leaves the user’s Locais, corrections and active Local as they were', () => {
    const bandas = materialId('mat:bandas')
    const here = CASA_FITTED({ type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, { type: 'setNeeds', name: 'Face Pulls', needs: [ELASTICOS, 'dumbbells'] })
    const file = material(
      { type: 'addCustom', id: bandas, name: 'elásticos' },
      { type: 'addGym', gymId: CASA, name: 'Casa' },
      { type: 'toggleHas', gymId: CASA, equipmentId: bandas },
      { type: 'addGym', gymId: GINASIO, name: 'Ginásio' },
      { type: 'setActiveGym', gymId: GINASIO },
      { type: 'setNeeds', name: 'Face Pulls', needs: [bandas] },
    )
    expect(file.custom.map((c) => c.id)).toEqual([bandas])
    expect(file.activeGymId).toBe(GINASIO)
    const merged = mergeEquipment(here, file)
    expect(merged.custom).toEqual(here.custom)
    expect(merged.gyms).toEqual([...here.gyms, { id: GINASIO, name: 'Ginásio', has: [] }])
    expect(merged.activeGymId).toBe(CASA)
    expect(needsOf(merged, 'Face Pulls')).toEqual([ELASTICOS, 'dumbbells'])
  })

  it('comes in as it is when no Material here shares its name', () => {
    const bandas = materialId('mat:bandas')
    const here = CASA_FITTED({ type: 'addCustom', id: ELASTICOS, name: 'Elásticos' })
    const file = material({ type: 'addCustom', id: bandas, name: 'Bandas' }, { type: 'addGym', gymId: GINASIO, name: 'Ginásio' }, { type: 'toggleHas', gymId: GINASIO, equipmentId: bandas })
    expect(mergeEquipment(here, file)).toEqual({ ...here, custom: [...here.custom, ...file.custom], gyms: [...here.gyms, ...file.gyms] })
  })
})
