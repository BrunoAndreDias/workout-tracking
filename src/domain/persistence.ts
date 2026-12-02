import type { SaveReport, SaveTarget } from './storageHealth.ts'
import type { DeviceKey, StoreKey } from './storeKeys.ts'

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

export type CopyReason = 'unreadable' | 'unsynced' | 'migrated' | 'replaced'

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
const COPY_KEY = /^(.+:(?:unreadable|unsynced|migrated|replaced):)(.+?)(?:#(\d+))?$/

const newestFirst = (a: RegExpExecArray, b: RegExpExecArray): number => (a[2] === b[2] ? Number(b[3] ?? 1) - Number(a[3] ?? 1) : a[2] < b[2] ? 1 : -1)

function storedKeys(storage: StorageLike): string[] {
  const keys: string[] = []
  for (let i = 0; i < (storage.length ?? 0); i++) {
    const key = storage.key?.(i)
    if (key) keys.push(key)
  }
  return keys
}

function pruneCopies(storage: StorageLike, making: string | null): void {
  if (!storage.removeItem) return
  const groups = new Map<string, RegExpExecArray[]>()
  for (const key of storedKeys(storage)) {
    const match = COPY_KEY.exec(key)
    if (match) groups.set(match[1], [...(groups.get(match[1]) ?? []), match])
  }
  for (const [prefix, copies] of groups) for (const [key] of copies.sort(newestFirst).slice(prefix === making ? KEPT_COPIES - 1 : KEPT_COPIES)) storage.removeItem(key)
}

function writeCopy(storage: StorageLike, prefix: string, copyKey: string, text: string): void {
  try {
    storage.setItem(copyKey, text)
  } catch (full) {
    if (!storage.removeItem) throw full
    pruneCopies(storage, prefix)
    storage.setItem(copyKey, text)
  }
  pruneCopies(storage, null)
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
    const prefix = `${key}:${reason}:`
    if (storedKeys(storage).some((other) => other.startsWith(prefix) && storage.getItem(other) === text)) return true
    writeCopy(storage, prefix, newCopyKey(storage, `${prefix}${new Date().toISOString()}`), text)
    return true
  } catch {
    return false
  }
}

export function saveItem(health: SaveReport, storage: StorageLike | null, key: StoreKey | DeviceKey, text: string, reportAs: SaveTarget = key): boolean {
  if (!storage) {
    health.reportSave(reportAs, false)
    return false
  }
  try {
    storage.setItem(key, text)
    health.reportSave(reportAs, true)
    return true
  } catch {
    health.reportSave(reportAs, false)
    return false
  }
}
