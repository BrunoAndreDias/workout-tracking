import { ids } from '../../../domain/workoutFixtures.ts'
import type { EquipmentAction } from '../equipmentChange.ts'
import { CASA, material } from '../testing.ts'

export const GINASIO = ids.gym('gym-ginasio')

export const CASA_FITTED = (...actions: EquipmentAction[]) =>
  material(
    { type: 'addGym', gymId: CASA, name: 'Casa' },
    { type: 'toggleHas', gymId: CASA, equipmentId: 'dumbbells' },
    { type: 'toggleHas', gymId: CASA, equipmentId: 'bench' },
    ...actions,
  )
