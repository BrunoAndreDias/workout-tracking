import { NEWER, openDeviceRecord } from './deviceRecord.ts'
import type { DeviceRecord } from './deviceRecord.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import type { SaveReport } from '../../storage/warning.ts'
import { isRecord } from '../../../domain/records.ts'
import { isRev } from '../../store-server/storeServer.ts'
import { DEVICE_ADDRESS, isStoreAddress } from '../../storage/addresses.ts'
import type { StoreAddress } from '../../storage/addresses.ts'
import type { Base } from './storeSync.ts'

type SyncedTexts = Partial<Record<StoreAddress, { readonly rev: number; readonly hash: string }>>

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

function parseTexts(raw: unknown): SyncedTexts | typeof NEWER | null {
  if (!isRecord(raw) || typeof raw.version !== 'number') return null
  if (raw.version > VERSION) return NEWER
  if (raw.version !== VERSION || !isRecord(raw.stores)) return null
  const texts: SyncedTexts = {}
  for (const [address, entry] of Object.entries(raw.stores)) {
    if (isStoreAddress(address) && isRecord(entry) && isRev(entry.rev) && typeof entry.hash === 'string') texts[address] = { rev: entry.rev, hash: entry.hash }
  }
  return texts
}

export const openSyncedTexts = (warning: SaveReport, storage: BrowserStorage): DeviceRecord<SyncedTexts> =>
  openDeviceRecord(warning, storage, DEVICE_ADDRESS.syncedText, parseTexts, (stores) => JSON.stringify({ version: VERSION, stores }))

export function syncedBase(texts: SyncedTexts, address: StoreAddress, rev: number | undefined): Base | null {
  if (rev === undefined) return null
  const synced = texts[address]
  return { rev, hash: synced !== undefined && synced.rev === rev ? synced.hash : null }
}

export function syncedTexts(bases: ReadonlyMap<StoreAddress, Base>): SyncedTexts {
  const texts: SyncedTexts = {}
  for (const [address, { rev, hash }] of bases) if (hash !== null) texts[address] = { rev, hash }
  return texts
}

export const changedSince = (base: Base | null, text: string): boolean => base !== null && base.hash !== null && base.hash !== hashText(text)

export const isSyncedText = (base: Base | null, text: string): boolean => base !== null && base.hash === hashText(text)
