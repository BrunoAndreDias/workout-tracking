import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn } from './pages.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { EQUIPMENT_SCHEMA_VERSION } from '../../equipment/equipmentDocument.ts'

const copies = (data: Record<string, string>, key: string) =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${key}:repaired:`))
    .map(([, v]) => v)

const BLANK = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: ' ' }, { id: 'e2', name: 'Supino' }, { id: 'e3', name: 'supino' }] })
const REMO = { id: ids.exercise('e4'), name: 'Remo' }

describe('a stored document whose names the app repairs as it reads them', () => {
  it('keeps the stored text aside before saving the repaired names over it', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: BLANK })
    const page = openOn(storage)
    const read = page.loadAll().exercises
    expect(storage.data[STORE_ADDRESS.exercises]).toBe(BLANK)
    expect(page.saveStore('exercises', [...read, REMO])).toBe(true)
    expect(copies(storage.data, STORE_ADDRESS.exercises)).toEqual([BLANK])
    expect(JSON.parse(storage.data[STORE_ADDRESS.exercises]).exercises).toEqual([...read, REMO])
  })

  it('keeps both texts when an older device writes blank names again after this build repaired them', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: BLANK })
    const page = openOn(storage)
    page.saveStore('exercises', page.loadAll().exercises)
    const olderDevice = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: '' }] })
    storage.data[STORE_ADDRESS.exercises] = olderDevice
    page.saveStore('exercises', page.loadAll().exercises)
    expect(copies(storage.data, STORE_ADDRESS.exercises).sort()).toEqual([BLANK, olderDevice].sort())
  })

  it('keeps nothing aside for a document it reads as stored, whatever order its keys are in', () => {
    const text = JSON.stringify({ exercises: [{ name: 'Supino', id: 'e1' }], version: EXERCISES_SCHEMA_VERSION })
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: text })
    const page = openOn(storage)
    page.saveStore('exercises', [...page.loadAll().exercises, REMO])
    expect(Object.keys(storage.data)).toEqual([STORE_ADDRESS.exercises])
  })

  it('leaves a correction stored under a cased name in place as it opens, and keeps that text aside before the next save', () => {
    const cased = JSON.stringify({ version: EQUIPMENT_SCHEMA_VERSION, custom: [], gyms: [], activeGymId: null, needs: { 'Supino Reto': ['bench'] } })
    const storage = memoryStorage({ [STORE_ADDRESS.equipment]: cased })
    const page = openOn(storage)
    const read = page.loadAll().equipment
    expect(storage.data[STORE_ADDRESS.equipment]).toBe(cased)
    expect(page.saveStore('equipment', { ...read, needs: { ...read.needs, planks: [] } })).toBe(true)
    expect(copies(storage.data, STORE_ADDRESS.equipment)).toEqual([cased])
    expect(JSON.parse(storage.data[STORE_ADDRESS.equipment]).needs).toEqual({ 'supino reto': ['bench'], planks: [] })
  })
})
