import { preserveCopy, saveItem } from './domain/persistence.ts'
import type { StorageLike } from './domain/persistence.ts'
import { reportSave } from './domain/storageHealth.ts'
import type { DeviceKey } from './domain/storeKeys.ts'

export const NEWER = Symbol('newer')

export interface DeviceRecord<T> {
  readonly value: T | null
  readonly save: (text: string) => boolean
}

type Read<T> = { kind: 'missing' } | { kind: 'read'; value: T } | { kind: 'unreadable'; text: string } | { kind: 'kept' }

function readRecord<T>(storage: StorageLike, key: DeviceKey, parse: (raw: unknown) => T | typeof NEWER | null): Read<T> {
  let text: string | null
  try {
    text = storage.getItem(key)
  } catch {
    return { kind: 'kept' }
  }
  if (text === null) return { kind: 'missing' }
  try {
    const value = parse(JSON.parse(text))
    if (value === NEWER) return { kind: 'kept' }
    return value === null ? { kind: 'unreadable', text } : { kind: 'read', value }
  } catch {
    return { kind: 'unreadable', text }
  }
}

export function openDeviceRecord<T>(storage: StorageLike, key: DeviceKey, parse: (raw: unknown) => T | typeof NEWER | null): DeviceRecord<T> {
  const read = readRecord(storage, key, parse)
  let uncopied = read.kind === 'unreadable' && !preserveCopy(storage, key, read.text, 'unreadable') ? read.text : null
  return {
    value: read.kind === 'read' ? read.value : null,
    save(text) {
      if (read.kind === 'kept') return false
      if (uncopied !== null && storage.getItem(key) === uncopied && !preserveCopy(storage, key, uncopied, 'unreadable')) {
        reportSave(key, false)
        return false
      }
      uncopied = null
      return saveItem(storage, key, text)
    },
  }
}
