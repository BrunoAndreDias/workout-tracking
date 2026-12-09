import type { SaveReport, SaveTarget } from './warning.ts'
import { DEVICE_ADDRESS, STORE_ADDRESSES } from '../addresses.ts'
import type { DeviceAddress, StoreAddress } from '../addresses.ts'

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

export type BrowserStorage = StorageLike & Pick<Storage, 'key' | 'length' | 'removeItem'>

const COPY_REASONS = ['unreadable', 'unsynced', 'migrated', 'repaired', 'replaced'] as const
export type CopyReason = (typeof COPY_REASONS)[number]

export function refusedByStorage(error: unknown): void {
  if (!(error instanceof DOMException)) throw error
}

export function browserStorageOf(host: { readonly localStorage: BrowserStorage | undefined }): BrowserStorage | null {
  try {
    return host.localStorage ?? null
  } catch (error) {
    refusedByStorage(error)
    return null
  }
}

export function storedText(storage: Pick<Storage, 'getItem'>, key: string): string | null {
  return storage.getItem(key) || null
}

type JsonRead = { readonly kind: 'failed' } | { readonly kind: 'absent' } | { readonly kind: 'unreadable'; readonly text: string } | { readonly kind: 'parsed'; readonly doc: unknown; readonly text: string }

export function readJson(storage: Pick<Storage, 'getItem'>, key: string): JsonRead {
  let text: string | null
  try {
    text = storedText(storage, key)
  } catch (error) {
    refusedByStorage(error)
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
const OWN_ADDRESSES: readonly string[] = [...STORE_ADDRESSES, ...Object.values(DEVICE_ADDRESS)]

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

function storedKeys(storage: BrowserStorage): string[] {
  const keys: string[] = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key) keys.push(key)
  }
  return keys
}

function pruneCopies(storage: BrowserStorage, key: string, roomFor: string | null): void {
  const own = OWN_ADDRESSES.includes(key) ? OWN_ADDRESSES : [...OWN_ADDRESSES, key]
  const groups = new Map<string, Copy[]>()
  for (const copy of storedKeys(storage).map((stored) => parseCopy(stored, own))) if (copy) groups.set(copy.group, [...(groups.get(copy.group) ?? []), copy])
  for (const [group, copies] of groups) for (const copy of copies.sort(newestFirst).slice(group === roomFor ? KEPT_COPIES - 1 : KEPT_COPIES)) storage.removeItem(copy.key)
}

function writeCopy(storage: BrowserStorage, key: string, group: string, copyKey: string, text: string): void {
  try {
    storage.setItem(copyKey, text)
  } catch (error) {
    refusedByStorage(error)
    pruneCopies(storage, key, group)
    storage.setItem(copyKey, text)
  }
  try {
    pruneCopies(storage, key, null)
  } catch (error) {
    refusedByStorage(error)
    console.error(`Storage could not prune the copies of ${key}`, error)
  }
}

function newCopyKey(storage: BrowserStorage, base: string): string {
  const numbers = storedKeys(storage).map((key) => (key === base ? 1 : key.startsWith(`${base}#`) ? Number(key.slice(base.length + 1)) || 0 : 0))
  let n = Math.max(0, ...numbers) + 1
  const keyAt = (at: number) => (at === 1 ? base : `${base}#${at}`)
  while (storage.getItem(keyAt(n)) !== null) n++
  return keyAt(n)
}

export function preserveCopy(storage: BrowserStorage, key: string, text: string, reason: CopyReason): boolean {
  try {
    const group = `${key}:${reason}:`
    if (storedKeys(storage).some((other) => other.startsWith(group) && storage.getItem(other) === text)) return true
    writeCopy(storage, key, group, newCopyKey(storage, `${group}${new Date().toISOString()}`), text)
    return true
  } catch (error) {
    refusedByStorage(error)
    return false
  }
}

function reportWrite(warning: SaveReport, reportAs: SaveTarget, write: () => void): boolean {
  try {
    write()
    warning.reportSave(reportAs, true)
    return true
  } catch (error) {
    refusedByStorage(error)
    warning.reportSave(reportAs, false)
    return false
  }
}

export function saveItem(warning: SaveReport, storage: StorageLike | null, address: StoreAddress | DeviceAddress, text: string, reportAs: SaveTarget): boolean {
  if (!storage) {
    warning.reportSave(reportAs, false)
    return false
  }
  return reportWrite(warning, reportAs, () => storage.setItem(address, text))
}

export function removeItem(warning: SaveReport, storage: Pick<Storage, 'removeItem'>, address: StoreAddress | DeviceAddress): boolean {
  return reportWrite(warning, address, () => storage.removeItem(address))
}
