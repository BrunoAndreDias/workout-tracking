import { mint } from '../../../../domain/brands.ts'
import { isGymId } from '../../../../domain/ids.ts'
import { changeEquipment } from '../change.ts'
import type { EquipmentAction } from '../change.ts'
import { freshEquipment, isCustomEquipmentId } from '../state.ts'
import type { EquipmentState } from '../state.ts'

export const materialId = (s: string) => mint(s, isCustomEquipmentId)

export const CASA = mint('gym-casa', isGymId)

export const ELASTICOS = materialId('mat:elasticos')

function withEquipmentChange(state: EquipmentState, action: EquipmentAction): EquipmentState {
  const next = changeEquipment(state, action)
  switch (next.kind) {
    case 'accepted':
      return next.state
    case 'unchanged':
      return state
    case 'refused':
      throw new Error(`Material change ${next.reason.change} refused: ${next.reason.rule}`)
  }
}

export const equipmentAfter = (from: EquipmentState, ...actions: EquipmentAction[]): EquipmentState => actions.reduce(withEquipmentChange, from)

export const material = (...actions: EquipmentAction[]) => equipmentAfter(freshEquipment(), ...actions)
