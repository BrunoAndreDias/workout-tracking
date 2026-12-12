import { brokenEquipmentRule } from './check.ts'
import { allEquipment, freshEquipment, isCustomEquipmentId, isEquipmentId } from './state.ts'
import type { CustomEquipment, EquipmentId, EquipmentState, Gym } from './state.ts'
import { isGymId } from '../../../domain/ids.ts'
import { defaultGymName, defaultMaterialName, withDefaultNames, withDistinctNames } from '../../../domain/names.ts'
import { isRecord } from '../../../domain/records.ts'
import { acceptedVersion, latestVersion } from '../../../domain/schemaVersions.ts'

const EQUIPMENT_VERSIONS = [1] as const

export const EQUIPMENT_SCHEMA_VERSION = latestVersion(EQUIPMENT_VERSIONS)

export function parseEquipment(raw: unknown): EquipmentState | null {
  if (!isRecord(raw) || acceptedVersion(raw, EQUIPMENT_VERSIONS) === undefined) return null
  const { custom: rawCustom, gyms: rawGyms, activeGymId, needs: rawNeeds } = raw
  if (!Array.isArray(rawCustom) || !Array.isArray(rawGyms) || !isRecord(rawNeeds)) return null

  const read: CustomEquipment[] = []
  for (const c of rawCustom) {
    if (!isRecord(c) || !isCustomEquipmentId(c.id) || typeof c.name !== 'string') return null
    read.push({ id: c.id, name: c.name })
  }
  const custom = withDistinctNames(read, defaultMaterialName, allEquipment(freshEquipment()).map((e) => e.label))
  const idList = (v: unknown): EquipmentId[] | null => (Array.isArray(v) && v.every(isEquipmentId) ? v : null)

  const readGyms: Gym[] = []
  for (const g of rawGyms) {
    const has = isRecord(g) ? idList(g.has) : null
    if (!isRecord(g) || !isGymId(g.id) || typeof g.name !== 'string' || !has) return null
    readGyms.push({ id: g.id, name: g.name, has })
  }
  const gyms = withDefaultNames(readGyms, defaultGymName)
  const active = activeGymId === null || isGymId(activeGymId) ? activeGymId : undefined
  if (active === undefined) return null

  const needs: Record<string, readonly EquipmentId[]> = {}
  for (const [key, ids] of Object.entries(rawNeeds)) {
    const list = idList(ids)
    if (!list) return null
    needs[key] = list
  }
  const state = { custom, gyms, activeGymId: active, needs }
  return brokenEquipmentRule(state) === null ? state : null
}

export const equipmentToDoc = ({ custom, gyms, activeGymId, needs }: EquipmentState): object => ({ custom, gyms, activeGymId, needs })
