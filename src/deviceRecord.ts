import { preserveCopy, saveItem, storedText } from './modules/storage/storageText.ts'
import type { StorageLike } from './modules/storage/storageText.ts'
import type { SaveReport } from './modules/storage/warning.ts'
import type { DeviceAddress } from './modules/storage/addresses.ts'

export const NEWER = Symbol('newer')

export interface DeviceRecord<T> {
  readonly value: T | null
  readonly save: (value: T) => boolean
}

type Read<T> = { kind: 'missing' } | { kind: 'read'; value: T } | { kind: 'unreadable'; text: string } | { kind: 'leftAsIs' }

function readRecord<T>(storage: StorageLike, key: DeviceAddress, parse: (raw: unknown) => T | typeof NEWER | null): Read<T> {
  let text: string | null
  try {
    text = storedText(storage, key)
  } catch {
    return { kind: 'leftAsIs' }
  }
  if (text === null) return { kind: 'missing' }
  let doc: unknown
  try {
    doc = JSON.parse(text)
  } catch {
    return { kind: 'unreadable', text }
  }
  const value = parse(doc)
  if (value === NEWER) return { kind: 'leftAsIs' }
  return value === null ? { kind: 'unreadable', text } : { kind: 'read', value }
}

function stillHolds(storage: StorageLike, key: DeviceAddress, text: string): boolean | null {
  try {
    return storage.getItem(key) === text
  } catch {
    return null
  }
}

export function openDeviceRecord<T>(health: SaveReport, storage: StorageLike, key: DeviceAddress, parse: (raw: unknown) => T | typeof NEWER | null, serialize: (value: T) => string): DeviceRecord<T> {
  const read = readRecord(storage, key, parse)
  let leftAsIs = read.kind === 'leftAsIs'
  let uncopied = read.kind === 'unreadable' && !preserveCopy(storage, key, read.text, 'unreadable') ? read.text : null
  return {
    value: read.kind === 'read' ? read.value : null,
    save(value) {
      if (leftAsIs) return false
      if (uncopied !== null) {
        const holds = stillHolds(storage, key, uncopied)
        if (holds === null) {
          leftAsIs = true
          return false
        }
        if (holds && !preserveCopy(storage, key, uncopied, 'unreadable')) {
          health.reportSave(key, false)
          return false
        }
      }
      uncopied = null
      return saveItem(health, storage, key, serialize(value))
    },
  }
}
