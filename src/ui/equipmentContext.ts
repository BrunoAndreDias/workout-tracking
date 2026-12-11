import { createContext, useContext } from 'react'
import type { EquipmentState } from '../modules/equipment/equipment.ts'
import type { EquipmentAction, EquipmentChanged } from '../modules/equipment/equipmentChange.ts'

interface EquipmentStore {
  readonly state: EquipmentState
  readonly dispatch: (action: EquipmentAction) => EquipmentChanged
}

export const EquipmentContext = createContext<EquipmentStore | null>(null)

export function useEquipment(): EquipmentStore {
  const store = useContext(EquipmentContext)
  if (!store) throw new Error('useEquipment must be used inside an EquipmentContext provider')
  return store
}
