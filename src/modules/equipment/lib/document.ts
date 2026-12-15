import { brokenEquipmentRule } from './check.ts'
import { allEquipment, freshEquipment, isCustomEquipmentId, isEquipmentId, needsByName } from './state.ts'
import type { CustomEquipment, EquipmentId, EquipmentState, Gym } from './state.ts'
import { isGymId } from '../../../domain/ids.ts'
import { defaultGymName, defaultMaterialName, withDefaultNames, withDistinctNames } from '../../../domain/names.ts'
import { isRecord } from '../../../domain/records.ts'
import { acceptedVersion, latestVersion } from '../../../domain/schemaVersions.ts'
import { readOf, refusedBy, STORED_RULES } from '../../../domain/storedRead.ts'
import type { StoredRead } from '../../../domain/storedRead.ts'

const EQUIPMENT_VERSIONS = [1] as const

export const EQUIPMENT_SCHEMA_VERSION = latestVersion(EQUIPMENT_VERSIONS)

function shapedEquipment(raw: Record<string, unknown>): EquipmentState | null {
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

  const needList: [string, readonly EquipmentId[]][] = []
  for (const [name, ids] of Object.entries(rawNeeds)) {
    const list = idList(ids)
    if (!list) return null
    needList.push([name, list])
  }
  const needs = needsByName(needList)
  return { custom, gyms, activeGymId: active, needs }
}

export function parseEquipment(raw: unknown): StoredRead<EquipmentState> {
  if (!isRecord(raw)) return refusedBy(STORED_RULES.notDocument)
  if (acceptedVersion(raw, EQUIPMENT_VERSIONS) === undefined) return refusedBy(STORED_RULES.unknownVersion)
  const state = shapedEquipment(raw)
  if (state === null) return refusedBy(STORED_RULES.shape)
  const rule = brokenEquipmentRule(state)
  return rule === null ? readOf(state) : refusedBy(rule)
}

export const equipmentToDoc = ({ custom, gyms, activeGymId, needs }: EquipmentState): object => ({ custom, gyms, activeGymId, needs })
