import { saveItem } from './domain/persistence.ts'
import type { StorageLike } from './domain/persistence.ts'
import { isRecord } from './domain/records.ts'
import { DEVICE_KEY, isStoreKey } from './domain/storeKeys.ts'
import type { StoreKey } from './domain/storeKeys.ts'

export type SyncedTexts = Partial<Record<StoreKey, { readonly rev: number; readonly hash: string }>>

const VERSION = 1

export function hashText(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return `${text.length}:${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)}`
}

export function readSyncedTexts(storage: StorageLike): SyncedTexts {
  const texts: SyncedTexts = {}
  try {
    const raw: unknown = JSON.parse(storage.getItem(DEVICE_KEY.syncedText) ?? 'null')
    if (!isRecord(raw) || raw.version !== VERSION || !isRecord(raw.stores)) return texts
    for (const [key, entry] of Object.entries(raw.stores)) {
      if (isStoreKey(key) && isRecord(entry) && Number.isInteger(entry.rev) && typeof entry.hash === 'string') texts[key] = { rev: entry.rev as number, hash: entry.hash }
    }
  } catch {
    return {}
  }
  return texts
}

export const saveSyncedTexts = (storage: StorageLike, texts: SyncedTexts): boolean => saveItem(storage, DEVICE_KEY.syncedText, JSON.stringify({ version: VERSION, stores: texts }))

const hashAt = (texts: SyncedTexts, key: StoreKey, rev: number | undefined): string | undefined => {
  const synced = texts[key]
  return synced !== undefined && synced.rev === rev ? synced.hash : undefined
}

export const changedSince = (texts: SyncedTexts, key: StoreKey, rev: number | undefined, text: string): boolean => {
  const hash = hashAt(texts, key, rev)
  return hash !== undefined && hash !== hashText(text)
}

export const isSyncedText = (texts: SyncedTexts, key: StoreKey, rev: number | undefined, text: string): boolean => hashAt(texts, key, rev) === hashText(text)
