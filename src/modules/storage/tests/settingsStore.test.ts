import { describe, expect, it } from 'vitest'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { SETTINGS_SCHEMA_VERSION } from '../../settings/settings.ts'
import { settingsAfter } from '../../settings/settingsAfter.ts'
import { openOn } from './pages.ts'
import { saveStore } from '../testing.ts'

const unreadableCopies = (data: Record<string, string>) => Object.keys(data).filter((k) => k.startsWith(`${STORE_ADDRESS.settings}:unreadable:`))

const doc = (rest: Record<string, unknown>, sound: unknown = true, automaticRest: unknown = true) => JSON.stringify({ version: SETTINGS_SCHEMA_VERSION, rest, sound, automaticRest, progression: DEFAULT_PROGRESSION })

const V1 = 1
const v1Doc = (sound = true) => JSON.stringify({ version: V1, rest: LENGTHS, sound })

const LENGTHS = { main: 180, secondary: 120, isolation: 90, abs: 60 }

describe('the settings store', () => {
  it('reads as the default lengths, with the sound on, when the browser holds none', () => {
    expect(openOn(memoryStorage({})).loadAll().settings).toEqual({ rest: LENGTHS, sound: true, automaticRest: true, progression: DEFAULT_PROGRESSION })
  })

  it('saves and reads back changed lengths', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    const settings = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 225 }, { type: 'setRestLength', role: 'abs', seconds: 45 })
    saveStore(page, 'settings', settings)
    expect(JSON.parse(storage.data[STORE_ADDRESS.settings])).toEqual({
      version: SETTINGS_SCHEMA_VERSION,
      rest: { main: 225, secondary: 120, isolation: 90, abs: 45 },
      sound: true,
      automaticRest: true,
      progression: DEFAULT_PROGRESSION,
    })
    expect(page.loadAll().settings).toEqual(settings)
  })

  it.each([
    ['a length that is not a multiple of 15', doc({ ...LENGTHS, main: 170 })],
    ['a length under 15 s', doc({ ...LENGTHS, abs: 0 })],
    ['a length over 10 min', doc({ ...LENGTHS, main: 615 })],
    ['a length that is not a number', doc({ ...LENGTHS, isolation: '90' })],
    ['a missing Role', doc({ main: 180, secondary: 120, isolation: 90 })],
    ['a sound that is not a switch', doc(LENGTHS, 'sim')],
    ['an automatic rest that is not a switch', doc(LENGTHS, true, 'sim')],
    ['no automatic rest key at the current version', JSON.stringify({ version: SETTINGS_SCHEMA_VERSION, rest: LENGTHS, sound: true })],
    ['a newer version', JSON.stringify({ version: SETTINGS_SCHEMA_VERSION + 1, rest: LENGTHS, sound: true, automaticRest: true })],
  ])('refuses a document with %s: it reads as the defaults and keeps the text aside', (_label, raw) => {
    const storage = memoryStorage({ [STORE_ADDRESS.settings]: raw })
    expect(openOn(storage).loadAll().settings).toEqual({ rest: LENGTHS, sound: true, automaticRest: true, progression: DEFAULT_PROGRESSION })
    expect(storage.data[STORE_ADDRESS.settings]).toBe(raw)
    expect(unreadableCopies(storage.data)).toHaveLength(1)
  })

  it('reads the longest and shortest lengths', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.settings]: doc({ ...LENGTHS, main: 600, abs: 15 }, false) })
    expect(openOn(storage).loadAll().settings).toEqual({ rest: { ...LENGTHS, main: 600, abs: 15 }, sound: false, automaticRest: true, progression: DEFAULT_PROGRESSION })
  })

  it('reads a version 1 document as automatic rest on, keeping its text aside before saving it at the current version', () => {
    const raw = v1Doc(false)
    const storage = memoryStorage({ [STORE_ADDRESS.settings]: raw })
    const page = openOn(storage)
    const loaded = page.loadAll().settings
    expect(loaded).toEqual({ rest: LENGTHS, sound: false, automaticRest: true, progression: DEFAULT_PROGRESSION })
    saveStore(page, 'settings', loaded)
    expect(JSON.parse(storage.data[STORE_ADDRESS.settings])).toEqual({ version: SETTINGS_SCHEMA_VERSION, rest: LENGTHS, sound: false, automaticRest: true, progression: DEFAULT_PROGRESSION })
    expect(Object.entries(storage.data).filter(([key]) => key.startsWith(`${STORE_ADDRESS.settings}:migrated:`)).map(([, text]) => text)).toEqual([raw])
  })

  it('reads a version 2 document as the default progression plus its own values, keeping its text aside before saving it at the current version', () => {
    const V2 = 2
    const raw = JSON.stringify({ version: V2, rest: { ...LENGTHS, main: 240 }, sound: false, automaticRest: false })
    const storage = memoryStorage({ [STORE_ADDRESS.settings]: raw })
    const page = openOn(storage)
    const loaded = page.loadAll().settings
    expect(loaded).toEqual({ rest: { ...LENGTHS, main: 240 }, sound: false, automaticRest: false, progression: DEFAULT_PROGRESSION })
    saveStore(page, 'settings', loaded)
    expect(JSON.parse(storage.data[STORE_ADDRESS.settings])).toEqual({ version: SETTINGS_SCHEMA_VERSION, rest: { ...LENGTHS, main: 240 }, sound: false, automaticRest: false, progression: DEFAULT_PROGRESSION })
    expect(Object.entries(storage.data).filter(([key]) => key.startsWith(`${STORE_ADDRESS.settings}:migrated:`)).map(([, text]) => text)).toEqual([raw])
  })

  it('saves and reads back a changed progression', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    const settings = settingsAfter({ type: 'setLoadBands', bands: [{ from: 0, step: 1 }, { from: 100, step: 5 }] }, { type: 'setNivel', nivel: 'advanced' })
    saveStore(page, 'settings', settings)
    expect(page.loadAll().settings).toEqual(settings)
  })

  it('reads automatic rest off and writes it back', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    saveStore(page, 'settings', settingsAfter({ type: 'setAutomaticRest', on: false }))
    expect(JSON.parse(storage.data[STORE_ADDRESS.settings]).automaticRest).toBe(false)
    expect(page.loadAll().settings.automaticRest).toBe(false)
  })

  it('writes no settings key in a browser that holds none', () => {
    const storage = memoryStorage({})
    openOn(storage).loadAll()
    expect(storage.data[STORE_ADDRESS.settings]).toBeUndefined()
  })
})
