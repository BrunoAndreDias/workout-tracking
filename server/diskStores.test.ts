import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import { readDiskStoreRows, readDiskStores } from './diskStores.ts'
import { openStores } from './storeApi.ts'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

function databaseFile() {
  const dir = mkdtempSync(join(tmpdir(), 'workout-disk-'))
  dirs.push(dir)
  return join(dir, 'workout.sqlite')
}

describe('readDiskStores', () => {
  it('reads every Store and snapshot the server wrote, in key and day order', () => {
    const file = databaseFile()
    const clock = { now: new Date(2026, 11, 4, 9, 0) }
    const stores = openStores(file, () => clock.now)
    stores.put(STORE_ADDRESS.workoutPlans, '{"v":1}', null)
    clock.now = new Date(2026, 11, 5, 9, 0)
    stores.put(STORE_ADDRESS.workoutPlans, '{"v":2}', 1)
    stores.put(STORE_ADDRESS.equipment, '{"e":1}', null)
    stores.close()

    expect(readDiskStores(file)).toEqual({
      stores: [
        { key: STORE_ADDRESS.equipment, doc: '{"e":1}', rev: 1, updatedAt: new Date(2026, 11, 5, 9, 0).toISOString() },
        { key: STORE_ADDRESS.workoutPlans, doc: '{"v":2}', rev: 2, updatedAt: new Date(2026, 11, 5, 9, 0).toISOString() },
      ],
      snapshots: [{ day: '2026-12-05', key: STORE_ADDRESS.workoutPlans, doc: '{"v":1}' }],
    })
  })

  it('reads a database whose tables are empty as no Store and no snapshot', () => {
    const file = databaseFile()
    const stores = openStores(file, () => new Date())
    stores.put(STORE_ADDRESS.exercises, '{}', null)
    stores.close()
    const db = new DatabaseSync(file)
    db.exec('DELETE FROM stores; DELETE FROM snapshots;')
    db.close()

    expect(readDiskStores(file)).toEqual({ stores: [], snapshots: [] })
  })

  it('reads the Stores alone without the snapshots, which may be gone', () => {
    const file = databaseFile()
    const stores = openStores(file, () => new Date(2026, 11, 4, 9, 0))
    stores.put(STORE_ADDRESS.exercises, '{"x":1}', null)
    stores.close()
    const db = new DatabaseSync(file)
    db.exec('DROP TABLE snapshots')
    db.close()

    expect(readDiskStoreRows(file)).toEqual([{ key: STORE_ADDRESS.exercises, doc: '{"x":1}', rev: 1, updatedAt: new Date(2026, 11, 4, 9, 0).toISOString() }])
    expect(() => readDiskStores(file)).toThrow('no such table: snapshots')
  })

  it('refuses a path with no database instead of creating one', () => {
    const file = databaseFile()
    expect(() => readDiskStores(file)).toThrow('unable to open database file')
    expect(() => statSync(file)).toThrow()
  })
})
