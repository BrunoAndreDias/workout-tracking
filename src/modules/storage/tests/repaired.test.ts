import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { openOn } from './pages.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'

const copies = (data: Record<string, string>, key: string) =>
  Object.entries(data)
    .filter(([k]) => k.startsWith(`${key}:repaired:`))
    .map(([, v]) => v)

const BLANK = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: ' ' }, { id: 'e2', name: 'Supino' }, { id: 'e3', name: 'supino' }] })
const REMO = { id: ids.exercise('e4'), name: 'Remo' }

describe('a stored document whose names the app repairs as it reads them', () => {
  it('reads the repaired names and keeps the stored text aside before saving over it', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.exercises]: BLANK })
    const page = openOn(storage)
    const read = page.loadAll().exercises
    expect(read.map((e) => e.name)).toEqual(['Exercício 1', 'Supino', 'supino (2)'])
    expect(page.saveStore('exercises', [...read, REMO])).toBe(true)
    expect(copies(storage.data, STORE_ADDRESS.exercises)).toEqual([BLANK])
    expect(JSON.parse(storage.data[STORE_ADDRESS.exercises]).exercises.map((e: { name: string }) => e.name)).toEqual(['Exercício 1', 'Supino', 'supino (2)', 'Remo'])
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
})
