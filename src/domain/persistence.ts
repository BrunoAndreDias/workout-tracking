import type { SaveReport, SaveTarget } from './storageHealth.ts'
import { DEVICE_ADDRESS, STORE_ADDRESSES } from '../modules/storage/addresses.ts'
import type { DeviceAddress, StoreAddress } from '../modules/storage/addresses.ts'

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'key' | 'length' | 'removeItem'>>
export type RemovableStorage = StorageLike & Pick<Storage, 'removeItem'>

export type BrowserStorage = RemovableStorage & Pick<Storage, 'key' | 'length'>

let installed: BrowserStorage | null = null

export function installStorage(storage: BrowserStorage): void {
  installed = storage
}

export function defaultStorage(): BrowserStorage | null {
  if (installed) return installed
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

const COPY_REASONS = ['unreadable', 'unsynced', 'migrated', 'replaced'] as const
export type CopyReason = (typeof COPY_REASONS)[number]

export function storedText(storage: Pick<Storage, 'getItem'>, key: string): string | null {
  return storage.getItem(key) || null
}

type JsonRead = { readonly kind: 'failed' } | { readonly kind: 'absent' } | { readonly kind: 'unreadable'; readonly text: string } | { readonly kind: 'parsed'; readonly doc: unknown; readonly text: string }

export function readJson(storage: Pick<Storage, 'getItem'>, key: string): JsonRead {
  let text: string | null
  try {
    text = storedText(storage, key)
  } catch {
    return { kind: 'failed' }
  }
  if (text === null) return { kind: 'absent' }
  try {
    return { kind: 'parsed', doc: JSON.parse(text), text }
  } catch {
    return { kind: 'unreadable', text }
  }
}

const KEPT_COPIES = 2
const OWN_KEYS: readonly string[] = [...STORE_ADDRESSES, ...Object.values(DEVICE_ADDRESS)]

interface Copy {
  readonly key: string
  readonly group: string
  readonly time: string
  readonly n: number
}

function parseCopy(key: string, own: readonly string[]): Copy | null {
  for (const owner of own)
    for (const reason of COPY_REASONS) {
      const group = `${owner}:${reason}:`
      if (!key.startsWith(group)) continue
      const [time, n] = key.slice(group.length).split('#')
      return { key, group, time, n: Number(n ?? 1) }
    }
  return null
}

const newestFirst = (a: Copy, b: Copy): number => (a.time === b.time ? b.n - a.n : a.time < b.time ? 1 : -1)

function storedKeys(storage: StorageLike): string[] {
  const keys: string[] = []
  for (let i = 0; i < (storage.length ?? 0); i++) {
    const key = storage.key?.(i)
    if (key) keys.push(key)
  }
  return keys
}

function pruneCopies(storage: StorageLike, key: string, roomFor: string | null): void {
  if (!storage.removeItem) return
  const own = OWN_KEYS.includes(key) ? OWN_KEYS : [...OWN_KEYS, key]
  const groups = new Map<string, Copy[]>()
  for (const copy of storedKeys(storage).map((stored) => parseCopy(stored, own))) if (copy) groups.set(copy.group, [...(groups.get(copy.group) ?? []), copy])
  for (const [group, copies] of groups) for (const copy of copies.sort(newestFirst).slice(group === roomFor ? KEPT_COPIES - 1 : KEPT_COPIES)) storage.removeItem(copy.key)
}

function writeCopy(storage: StorageLike, key: string, group: string, copyKey: string, text: string): void {
  try {
    storage.setItem(copyKey, text)
  } catch (full) {
    if (!storage.removeItem) throw full
    pruneCopies(storage, key, group)
    storage.setItem(copyKey, text)
  }
  try {
    pruneCopies(storage, key, null)
  } catch {
    return
  }
}

function newCopyKey(storage: StorageLike, base: string): string {
  const numbers = storedKeys(storage).map((key) => (key === base ? 1 : key.startsWith(`${base}#`) ? Number(key.slice(base.length + 1)) || 0 : 0))
  let n = Math.max(0, ...numbers) + 1
  const keyAt = (at: number) => (at === 1 ? base : `${base}#${at}`)
  while (storage.getItem(keyAt(n)) !== null) n++
  return keyAt(n)
}

export function preserveCopy(storage: StorageLike, key: string, text: string, reason: CopyReason): boolean {
  try {
    const group = `${key}:${reason}:`
    if (storedKeys(storage).some((other) => other.startsWith(group) && storage.getItem(other) === text)) return true
    writeCopy(storage, key, group, newCopyKey(storage, `${group}${new Date().toISOString()}`), text)
    return true
  } catch {
    return false
  }
}

function reportWrite(health: SaveReport, reportAs: SaveTarget, write: () => void): boolean {
  try {
    write()
    health.reportSave(reportAs, true)
    return true
  } catch {
    health.reportSave(reportAs, false)
    return false
  }
}

export function saveItem(health: SaveReport, storage: StorageLike | null, key: StoreAddress | DeviceAddress, text: string, reportAs: SaveTarget = key): boolean {
  if (!storage) {
    health.reportSave(reportAs, false)
    return false
  }
  return reportWrite(health, reportAs, () => storage.setItem(key, text))
}

export function removeItem(health: SaveReport, storage: RemovableStorage, key: StoreAddress | DeviceAddress): boolean {
  return reportWrite(health, key, () => storage.removeItem(key))
}
