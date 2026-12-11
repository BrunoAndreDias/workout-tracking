import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SUPINO } from '../../../domain/workoutFixtures.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import { DEVICE_ADDRESS } from '../../storage/addresses.ts'
import { openRestRecord, REST_RECORD_VERSION } from '../restRecord.ts'
import { restInWorkouts, restView } from '../restTimer.ts'
import type { Rest } from '../restTimer.ts'
import { NOW, onDay, RAISE, S1, threeSets, workouts } from './restFixtures.ts'

const rest: Rest = { sessionId: S1, exerciseId: SUPINO, setIndex: 0, startedAt: NOW, endsAt: NOW + 180_000, total: 180_000 }
const at = (seconds: number) => NOW + seconds * 1000

const reload = (storage: ReturnType<typeof memoryStorage>) => openRestRecord(createStorageWarning(), storage)

describe('a running rest survives a reload', () => {
  it('opens counting with the time left at the new page', () => {
    const storage = memoryStorage({})
    reload(storage).save(rest)
    const restored = reload(storage).restore(at(60))
    expect(restored).toEqual(rest)
    expect(restored && restView(restored, at(60))).toMatchObject({ label: '2:00', phase: 'counting' })
  })

  it('keeps the +15 or −15 made before the reload', () => {
    const storage = memoryStorage({})
    const record = reload(storage)
    record.save(rest)
    record.save({ ...rest, endsAt: rest.endsAt + 15_000, total: 195_000 })
    const restored = reload(storage).restore(at(60))
    expect(restored && restView(restored, at(60))).toMatchObject({ label: '2:15' })
  })

  it('opens ended, saying “Vai!”, when its end passed while the page was gone', () => {
    const storage = memoryStorage({})
    reload(storage).save(rest)
    const restored = reload(storage).restore(at(182))
    expect(restored && restView(restored, at(182))).toMatchObject({ label: 'Vai!', phase: 'ended' })
  })

  it('does not open once its ended window has passed', () => {
    const storage = memoryStorage({})
    reload(storage).save(rest)
    expect(reload(storage).restore(at(184))).toBeNull()
    expect(reload(storage).restore(at(3600))).toBeNull()
  })

  it('is cleared when the rest goes, by Saltar, a cancel or the bar hiding', () => {
    const storage = memoryStorage({})
    const record = reload(storage)
    record.save(rest)
    record.save(null)
    expect(reload(storage).restore(at(60))).toBeNull()
    expect(JSON.parse(storage.data[DEVICE_ADDRESS.rest])).toEqual({ version: REST_RECORD_VERSION, rest: null })
  })

  it('is never written by a page that starts no rest', () => {
    const storage = memoryStorage({})
    const record = reload(storage)
    record.save(null)
    expect(storage.data[DEVICE_ADDRESS.rest]).toBeUndefined()
  })

  it('is not written again when the page hands back the rest it restored', () => {
    const storage = memoryStorage({})
    reload(storage).save(rest)
    let writes = 0
    const write = storage.setItem
    storage.setItem = (key, value) => {
      writes++
      write(key, value)
    }
    const record = reload(storage)
    const restored = record.restore(at(60))
    record.save(restored)
    expect(writes).toBe(0)
  })
})

describe('a rest whose set is gone', () => {
  it('stays while its session holds its Exercise', () => {
    expect(restInWorkouts(rest, workouts(onDay([threeSets(SUPINO)])))).toBe(rest)
  })

  it('goes when its session was removed, here or on another device', () => {
    expect(restInWorkouts(rest, { ...workouts(onDay([threeSets(SUPINO)])), sessions: [] })).toBeNull()
  })

  it('goes when its Exercise was removed from the session', () => {
    expect(restInWorkouts(rest, workouts(onDay([threeSets(RAISE)])))).toBeNull()
  })
})

describe('a rest record the app cannot read', () => {
  const ISO = new Date(NOW).toISOString()

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    ['not JSON', '{nope'],
    ['a missing rest', JSON.stringify({ version: REST_RECORD_VERSION })],
    ['a rest with no end', JSON.stringify({ version: REST_RECORD_VERSION, rest: { ...rest, endsAt: null } })],
    ['a negative set', JSON.stringify({ version: REST_RECORD_VERSION, rest: { ...rest, setIndex: -1 } })],
    ['no version', JSON.stringify({ rest })],
  ])('opens no rest and is kept aside under :unreadable: before the next rest is saved: %s', (_, text) => {
    const storage = memoryStorage({ [DEVICE_ADDRESS.rest]: text })
    const record = openRestRecord(createStorageWarning(), storage)
    expect(record.restore(NOW)).toBeNull()
    expect(storage.data[`${DEVICE_ADDRESS.rest}:unreadable:${ISO}`]).toBe(text)
    record.save(rest)
    expect(JSON.parse(storage.data[DEVICE_ADDRESS.rest])).toEqual({ version: REST_RECORD_VERSION, rest })
  })

  it('is never written over when a newer version of the app wrote it', () => {
    const newer = JSON.stringify({ version: REST_RECORD_VERSION + 1, rest, later: true })
    const storage = memoryStorage({ [DEVICE_ADDRESS.rest]: newer })
    const record = openRestRecord(createStorageWarning(), storage)
    expect(record.restore(NOW)).toBeNull()
    record.save(rest)
    record.save(null)
    expect(storage.data[DEVICE_ADDRESS.rest]).toBe(newer)
  })
})
