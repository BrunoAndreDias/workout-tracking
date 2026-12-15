import { STORED_RULES } from '../../../domain/storedRead.ts'
import { preserveCopy, refusedByStorage, saveItem, storedText } from '../../storage/storageText.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import type { SaveReport } from '../../storage/warning.ts'
import type { DeviceAddress } from '../../storage/addresses.ts'

export const NEWER = Symbol('newer')

export interface DeviceRecord<T> {
  readonly value: T | null
  readonly save: (value: T) => boolean
}

const logUnreadable = (address: DeviceAddress, rule: string) => console.error(`Storage refused the stored ${address}`, rule)

const logRefused = (address: DeviceAddress, error: unknown) => console.error(`Reading ${address} failed, so this page leaves it as it is`, error)

type Read<T> = { kind: 'missing' } | { kind: 'read'; value: T } | { kind: 'unreadable'; text: string } | { kind: 'leftAsIs' }

function readRecord<T>(storage: Pick<Storage, 'getItem'>, address: DeviceAddress, parse: (raw: unknown) => T | typeof NEWER | null): Read<T> {
  let text: string | null
  try {
    text = storedText(storage, address)
  } catch (error) {
    refusedByStorage(error)
    logRefused(address, error)
    return { kind: 'leftAsIs' }
  }
  if (text === null) return { kind: 'missing' }
  let doc: unknown
  try {
    doc = JSON.parse(text)
  } catch {
    logUnreadable(address, STORED_RULES.notJson)
    return { kind: 'unreadable', text }
  }
  const value = parse(doc)
  if (value === NEWER) return { kind: 'leftAsIs' }
  if (value === null) {
    logUnreadable(address, STORED_RULES.shape)
    return { kind: 'unreadable', text }
  }
  return { kind: 'read', value }
}

function stillHolds(storage: Pick<Storage, 'getItem'>, address: DeviceAddress, text: string): boolean | null {
  try {
    return storage.getItem(address) === text
  } catch (error) {
    refusedByStorage(error)
    logRefused(address, error)
    return null
  }
}

export function openDeviceRecord<T>(warning: SaveReport, storage: BrowserStorage, address: DeviceAddress, parse: (raw: unknown) => T | typeof NEWER | null, serialize: (value: T) => string): DeviceRecord<T> {
  const read = readRecord(storage, address, parse)
  let leftAsIs = read.kind === 'leftAsIs'
  let uncopied = read.kind === 'unreadable' && !preserveCopy(storage, address, read.text, 'unreadable') ? read.text : null
  return {
    value: read.kind === 'read' ? read.value : null,
    save(value) {
      if (leftAsIs) return false
      if (uncopied !== null) {
        const holds = stillHolds(storage, address, uncopied)
        if (holds === null) {
          leftAsIs = true
          return false
        }
        if (holds && !preserveCopy(storage, address, uncopied, 'unreadable')) {
          warning.reportSave(address, false)
          return false
        }
      }
      uncopied = null
      return saveItem(warning, storage, address, serialize(value), address)
    },
  }
}
