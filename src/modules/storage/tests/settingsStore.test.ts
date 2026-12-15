import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { SETTINGS_SCHEMA_VERSION } from '../../settings/settings.ts'
import { settingsAfter } from '../../settings/settingsAfter.ts'
import { openOn } from './pages.ts'
import { saveStore } from '../testing.ts'

const unreadableCopies = (data: Record<string, string>) => Object.keys(data).filter((k) => k.startsWith(`${STORE_ADDRESS.settings}:unreadable:`))

const doc = (rest: Record<string, unknown>, sound: unknown = true) => JSON.stringify({ version: SETTINGS_SCHEMA_VERSION, rest, sound })

const LENGTHS = { main: 180, secondary: 120, isolation: 90, abs: 60 }

describe('the settings store', () => {
  it('reads as the default lengths, with the sound on, when the browser holds none', () => {
    expect(openOn(memoryStorage({})).loadAll().settings).toEqual({ rest: LENGTHS, sound: true })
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
    ['a newer version', JSON.stringify({ version: SETTINGS_SCHEMA_VERSION + 1, rest: LENGTHS, sound: true })],
  ])('refuses a document with %s: it reads as the defaults and keeps the text aside', (_label, raw) => {
    const storage = memoryStorage({ [STORE_ADDRESS.settings]: raw })
    expect(openOn(storage).loadAll().settings).toEqual({ rest: LENGTHS, sound: true })
    expect(storage.data[STORE_ADDRESS.settings]).toBe(raw)
    expect(unreadableCopies(storage.data)).toHaveLength(1)
  })

  it('reads the longest and shortest lengths', () => {
    const storage = memoryStorage({ [STORE_ADDRESS.settings]: doc({ ...LENGTHS, main: 600, abs: 15 }, false) })
    expect(openOn(storage).loadAll().settings).toEqual({ rest: { ...LENGTHS, main: 600, abs: 15 }, sound: false })
  })
})
