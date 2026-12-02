import { NEWER, openDeviceRecord } from './deviceRecord.ts'
import { memoryStorage } from './domain/memoryStorage.ts'
import { preserveCopy, saveItem } from './domain/persistence.ts'
import type { BrowserStorage } from './domain/persistence.ts'
import { isRecord } from './domain/records.ts'
import type { StorageReport } from './domain/storageHealth.ts'
import { DEVICE_KEY, isStoreKey, STORE_KEYS } from './domain/storeKeys.ts'
import type { StoreKey } from './domain/storeKeys.ts'
import { formatHave, parsePutReply, parseStoreList } from './domain/storeProtocol.ts'
import type { PutBody, Stored, StoreList, StoreRevs } from './domain/storeProtocol.ts'
import { changedSince, hashText, isSyncedText, openSyncedTexts } from './syncedText.ts'

export type SyncStatus = 'connected' | 'offline' | 'conflict' | 'refused' | 'failed'

interface SyncMeta {
  revs: Partial<Record<StoreKey, number>>
  pending: StoreKey[]
}

export interface Sync {
  /** localStorage, plus: each change to a store is sent to the server shortly after. */
  readonly storage: BrowserStorage
  readonly status: () => SyncStatus
  readonly subscribe: (listener: () => void) => () => void
  /** Sends every changed store now, or while offline with none to send asks the server whether it answers again. */
  readonly flush: () => Promise<void>
  /** Forgets this browser's changes to the conflicting stores, so the next start takes the server's copies. */
  readonly dropConflicts: () => void
}

interface SyncOptions {
  readonly storage: BrowserStorage
  readonly health: StorageReport
  readonly fetch?: typeof fetch
  readonly base?: string
  readonly debounceMs?: number
  readonly retryMs?: number
  readonly pullTimeoutMs?: number
  readonly pushTimeoutMs?: number
}

type Answer<T> = { kind: 'ok'; body: T } | { kind: 'conflict' } | { kind: 'refused' } | { kind: 'offline' }

const RANK: Record<SyncStatus, number> = { connected: 0, offline: 1, refused: 2, failed: 3, conflict: 4 }

const worst = (statuses: readonly SyncStatus[]): SyncStatus => statuses.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'connected')

async function requestJson<T>(request: typeof fetch, url: string, init: RequestInit, check: (body: unknown) => T | null, timeoutMs: number): Promise<Answer<T>> {
  let res: Response
  let json: unknown = null
  try {
    res = await request(url, { ...init, signal: AbortSignal.timeout(timeoutMs) })
    if (res.ok) json = await res.json()
  } catch {
    return { kind: 'offline' }
  }
  if (res.status === 409) return { kind: 'conflict' }
  if (res.status >= 400 && res.status < 500) return { kind: 'refused' }
  const body = res.ok ? check(json) : null
  return body === null ? { kind: 'offline' } : { kind: 'ok', body }
}

const STORES_PATH = '/api/stores'
const PULL_TIMEOUT_MS = 4000

function unreadableStores(): BrowserStorage {
  const storage = memoryStorage()
  const read = storage.getItem
  storage.getItem = (key: string) => {
    if (isStoreKey(key)) throw new DOMException('The server did not answer.', 'NetworkError')
    return read(key)
  }
  return storage
}

export async function readServerCopy(request: typeof fetch = globalThis.fetch, timeoutMs = PULL_TIMEOUT_MS): Promise<BrowserStorage> {
  const answer = await requestJson(request, STORES_PATH, {}, (body) => parseStoreList(body, () => null), timeoutMs)
  if (answer.kind !== 'ok') return unreadableStores()
  const storage = memoryStorage()
  for (const [key, stored] of Object.entries(answer.body)) storage.setItem(key, stored.doc)
  return storage
}

const emptyMeta = (): SyncMeta => ({ revs: {}, pending: [] })

const META_VERSION = 1

function parseMeta(raw: unknown): SyncMeta | typeof NEWER | null {
  if (!isRecord(raw)) return null
  const version = 'version' in raw ? raw.version : META_VERSION
  if (typeof version === 'number' && version > META_VERSION) return NEWER
  if (version !== META_VERSION) return null
  const { revs = {}, pending = [] } = raw
  if (!isRecord(revs) || !Array.isArray(pending)) return null
  const meta: SyncMeta = { revs: {}, pending: pending.filter(isStoreKey) }
  for (const [key, rev] of Object.entries(revs)) if (isStoreKey(key) && typeof rev === 'number' && Number.isInteger(rev)) meta.revs[key] = rev
  return meta
}

/**
 * Brings localStorage in step with the server before the app reads it: a store changed here and not yet sent is sent
 * (it may conflict), and so is one whose text differs from the text last synced at its rev, even when the bookkeeping
 * lost that it changed. Any other store the server has replaces the local one (a local one that is not the text this
 * browser last synced at its rev is first kept under `<key>:unsynced:<ISO time>`); when the storage can keep neither that copy nor the server's, the store
 * is a conflict. A store only this browser has is uploaded from its text here, which is how data from before the server arrives there: the app itself writes a store only after the user changes it.
 * With no server it changes nothing and starts `offline`, and while `offline` it tries again every `retryMs` until the
 * server answers. Then every change to a store through `storage` is sent after `debounceMs`.
 */
export async function startSync({ storage, health, fetch: request = globalThis.fetch, base = STORES_PATH, debounceMs = 300, retryMs = 15_000, pullTimeoutMs = PULL_TIMEOUT_MS, pushTimeoutMs = 20_000 }: SyncOptions): Promise<Sync> {
  const metaRecord = openDeviceRecord(health, storage, DEVICE_KEY.sync, parseMeta, (value) => JSON.stringify(value))
  const meta = metaRecord.value ?? emptyMeta()
  const syncedRecord = openSyncedTexts(health, storage)
  const synced = syncedRecord.value ?? {}
  const unread = new Set<StoreKey>()
  const readAtStart = (key: StoreKey): { local: string | null } | null => {
    if (unread.has(key)) return null
    try {
      return { local: storage.getItem(key) }
    } catch {
      unread.add(key)
      health.reportUnread(key)
      return null
    }
  }
  for (const key of STORE_KEYS) {
    const local = readAtStart(key)?.local ?? null
    if (local !== null && !meta.pending.includes(key) && changedSince(synced, key, meta.revs[key], local)) meta.pending = [...meta.pending, key]
  }
  const conflicts = new Set<StoreKey>()
  const refused = new Set<StoreKey>()
  const listeners = new Set<() => void>()
  let status: SyncStatus = 'connected'
  let retry: ReturnType<typeof setTimeout> | undefined

  const saveMeta = () => {
    syncedRecord.save(synced)
    metaRecord.save(meta)
  }
  const inStep = (key: StoreKey, rev: number, doc: string) => {
    meta.revs[key] = rev
    if (synced[key]?.rev !== rev) synced[key] = { rev, hash: hashText(doc) }
  }
  const forget = (key: StoreKey) => {
    delete meta.revs[key]
    delete synced[key]
  }
  const setStatus = (next: SyncStatus) => {
    if (RANK[status] > RANK.offline && RANK[next] <= RANK[status]) return
    clearTimeout(retry)
    if (next === 'offline') retry = setTimeout(() => void flush(), retryMs)
    if (status === next) return
    status = next
    for (const listener of listeners) listener()
  }
  const fail = (error: unknown) => {
    console.error(error)
    setStatus(conflicts.size > 0 ? 'conflict' : 'failed')
  }
  const unpend = (key: StoreKey) => {
    meta.pending = meta.pending.filter((k) => k !== key)
  }

  async function push(key: StoreKey): Promise<SyncStatus> {
    const doc = storage.getItem(key)
    if (doc === null) {
      unpend(key)
      return 'connected'
    }
    const init = { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ doc, baseRev: meta.revs[key] ?? null } satisfies PutBody) }
    const answer = await requestJson(request, `${base}/${encodeURIComponent(key)}`, init, parsePutReply, pushTimeoutMs)
    if (answer.kind === 'conflict') conflicts.add(key)
    if (answer.kind === 'refused') refused.add(key)
    if (answer.kind !== 'ok') return answer.kind
    inStep(key, answer.body.rev, doc)
    if (storage.getItem(key) === doc) unpend(key)
    return 'connected'
  }

  async function pushPending() {
    const keys = meta.pending.filter((k) => !conflicts.has(k) && !refused.has(k) && !unread.has(k))
    if (keys.length === 0) {
      if (status === 'offline') setStatus((await fetchRemote()) ? 'connected' : 'offline')
      return
    }
    const outcomes: SyncStatus[] = []
    try {
      for (const key of keys) outcomes.push(await push(key))
    } finally {
      saveMeta()
    }
    setStatus(worst(outcomes))
  }

  let queue = Promise.resolve()
  const flush = () => (queue = queue.then(pushPending).catch(fail))
  let timer: ReturnType<typeof setTimeout> | undefined
  const markPending = (key: StoreKey) => {
    if (!meta.pending.includes(key)) {
      meta.pending = [...meta.pending, key]
      saveMeta()
    }
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), debounceMs)
  }

  async function fetchRemote(): Promise<StoreList | null> {
    const held: StoreRevs = {}
    for (const key of STORE_KEYS) if (!unread.has(key) && meta.revs[key] !== undefined && storage.getItem(key) !== null) held[key] = meta.revs[key]
    const have = formatHave(held)
    const url = have === '' ? base : `${base}?have=${encodeURIComponent(have)}`
    const answer = await requestJson(request, url, {}, (body) => parseStoreList(body, (key, rev) => (meta.revs[key] === rev ? storage.getItem(key) : null)), pullTimeoutMs)
    return answer.kind === 'ok' ? answer.body : null
  }

  const differs = (key: StoreKey, text: string | null): boolean => {
    try {
      return storage.getItem(key) !== text
    } catch {
      return true
    }
  }

  const takeReport = (key: StoreKey) => `${key}:take` as const

  function take(key: StoreKey, local: string | null, server: Stored): boolean {
    if (local !== server.doc) {
      const unsent = local !== null && !isSyncedText(synced, key, meta.revs[key], local)
      if (unsent && !preserveCopy(storage, key, local, 'unsynced')) return false
      if (!saveItem(health, storage, key, server.doc, takeReport(key))) return false
    }
    inStep(key, server.rev, server.doc)
    unpend(key)
    return true
  }

  const remote = await fetchRemote().catch((error: unknown) => {
    fail(error)
    return null
  })
  if (remote) {
    for (const key of STORE_KEYS) {
      const read = readAtStart(key)
      if (read === null) continue
      const { local } = read
      const server = remote[key]
      if (local !== null && meta.pending.includes(key)) continue
      if (server) {
        if (!take(key, local, server)) {
          conflicts.add(key)
          health.reportSave(takeReport(key), false)
        }
      } else if (local !== null) {
        forget(key)
        meta.pending = [...meta.pending, key]
      }
    }
    if (conflicts.size > 0) setStatus('conflict')
  } else {
    setStatus('offline')
  }
  saveMeta()
  if (remote) await flush()

  return {
    storage: {
      getItem: (key) => storage.getItem(key),
      setItem(key, value) {
        const changed = isStoreKey(key) && differs(key, value)
        storage.setItem(key, value)
        if (changed) markPending(key)
      },
      removeItem(key) {
        const changed = isStoreKey(key) && differs(key, null)
        storage.removeItem(key)
        if (changed) markPending(key)
      },
      key: (index) => storage.key(index),
      get length() {
        return storage.length
      },
    },
    status: () => status,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    flush,
    dropConflicts() {
      for (const key of conflicts) {
        unpend(key)
        forget(key)
      }
      saveMeta()
    },
  }
}
