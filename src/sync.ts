import { memoryStorage } from './domain/memoryStorage.ts'
import { preserveCopy, saveItem } from './domain/persistence.ts'
import type { BrowserStorage } from './domain/persistence.ts'
import { isRecord } from './domain/records.ts'
import { reportSave } from './domain/storageHealth.ts'
import { DEVICE_KEY, isStoreKey, STORE_KEYS } from './domain/storeKeys.ts'
import type { StoreKey } from './domain/storeKeys.ts'
import { formatHave, parsePutReply, parseStoreList } from './domain/storeProtocol.ts'
import type { PutBody, Stored, StoreList, StoreRevs } from './domain/storeProtocol.ts'
import { changedSince, hashText, isSyncedText, readSyncedTexts, saveSyncedTexts } from './syncedText.ts'

/**
 * `connected`: every change made here has reached the server or is on its way. `offline`: the server did not answer, it
 * failed (5xx), or its answer was not the expected JSON, and changes wait in this browser. `conflict`: another device
 * wrote a store this browser also changed (409), or this browser's storage could not take the server's copy, so this
 * browser stops sending it until the user reloads the server's copy. `refused`: the server refused a change (any other 4xx), so this browser keeps it pending and stops sending
 * that store until the next start ([ADR-0008](../docs/adr/0008-refused-changes-and-the-crash-page.md)). `failed`: the
 * sync code threw, which it logs, and it stops retrying on its own ([ADR-0013](../docs/adr/0013-a-sync-error-is-not-offline.md)).
 * Only a reload leaves `conflict`, `failed` or `refused`, and each outranks `offline`.
 */
export type SyncStatus = 'connected' | 'offline' | 'conflict' | 'refused' | 'failed'

/**
 * Device-local bookkeeping: the server rev each store was last in step with, the stores changed here since, and the
 * stores whose local copy is only the app's default, which no side had before and the user has not changed yet.
 */
interface SyncMeta {
  revs: Partial<Record<StoreKey, number>>
  pending: StoreKey[]
  fresh: StoreKey[]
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

const emptyMeta = (): SyncMeta => ({ revs: {}, pending: [], fresh: [] })

function readMeta(storage: BrowserStorage): SyncMeta {
  try {
    const raw: unknown = JSON.parse(storage.getItem(DEVICE_KEY.sync) ?? 'null')
    if (!isRecord(raw)) return emptyMeta()
    const { revs, pending, fresh } = raw
    const keys = (list: unknown) => (Array.isArray(list) ? list.filter(isStoreKey) : [])
    const meta: SyncMeta = { revs: {}, pending: keys(pending), fresh: keys(fresh) }
    if (isRecord(revs)) {
      for (const [key, rev] of Object.entries(revs)) if (isStoreKey(key) && typeof rev === 'number' && Number.isInteger(rev)) meta.revs[key] = rev
    }
    return meta
  } catch {
    return emptyMeta()
  }
}

/**
 * Brings localStorage in step with the server before the app reads it: a store changed here and not yet sent is sent
 * (it may conflict), and so is one whose text differs from the text last synced at its rev, even when the bookkeeping
 * lost that it changed. Any other store the server has replaces the local one (a local one that is not the text this
 * browser last synced at its rev is first kept under `<key>:unsynced:<ISO time>`); when the storage can keep neither that copy nor the server's, the store
 * is a conflict. A store only this browser has is uploaded, which is how data from before the server arrives there.
 * With no server it changes nothing and starts `offline`, and while `offline` it tries again every `retryMs` until the
 * server answers. Then every change to a store through `storage` is sent after `debounceMs`, except the first write of
 * a store this browser did not have: that is the app saving its default, and uploading it could replace another
 * browser's real data. Such a store is sent once a later write changes it.
 */
export async function startSync({ storage, fetch: request = globalThis.fetch, base = STORES_PATH, debounceMs = 300, retryMs = 15_000, pullTimeoutMs = PULL_TIMEOUT_MS, pushTimeoutMs = 20_000 }: SyncOptions): Promise<Sync> {
  const meta = readMeta(storage)
  const synced = readSyncedTexts(storage)
  for (const key of STORE_KEYS) {
    const local = storage.getItem(key)
    if (local !== null && !meta.pending.includes(key) && changedSince(synced, key, meta.revs[key], local)) meta.pending = [...meta.pending, key]
  }
  const conflicts = new Set<StoreKey>()
  const refused = new Set<StoreKey>()
  const listeners = new Set<() => void>()
  let status: SyncStatus = 'connected'
  let retry: ReturnType<typeof setTimeout> | undefined

  const saveMeta = () => {
    saveSyncedTexts(storage, synced)
    saveItem(storage, DEVICE_KEY.sync, JSON.stringify(meta))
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
    const keys = meta.pending.filter((k) => !conflicts.has(k) && !refused.has(k))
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
    for (const key of STORE_KEYS) if (meta.revs[key] !== undefined && storage.getItem(key) !== null) held[key] = meta.revs[key]
    const have = formatHave(held)
    const url = have === '' ? base : `${base}?have=${encodeURIComponent(have)}`
    const answer = await requestJson(request, url, {}, (body) => parseStoreList(body, (key, rev) => (meta.revs[key] === rev ? storage.getItem(key) : null)), pullTimeoutMs)
    return answer.kind === 'ok' ? answer.body : null
  }

  const takeReport = (key: StoreKey) => `${key}:take` as const

  function take(key: StoreKey, server: Stored): boolean {
    const local = storage.getItem(key)
    if (local !== server.doc) {
      const unsent = local !== null && !meta.fresh.includes(key) && !isSyncedText(synced, key, meta.revs[key], local)
      if (unsent && !preserveCopy(storage, key, local, 'unsynced')) return false
      if (!saveItem(storage, key, server.doc, takeReport(key))) return false
    }
    inStep(key, server.rev, server.doc)
    unpend(key)
    meta.fresh = meta.fresh.filter((k) => k !== key)
    return true
  }

  const remote = await fetchRemote().catch((error: unknown) => {
    fail(error)
    return null
  })
  if (remote) {
    for (const key of STORE_KEYS) {
      const local = storage.getItem(key)
      const server = remote[key]
      if (local !== null && meta.pending.includes(key)) continue
      if (server) {
        if (!take(key, server)) {
          conflicts.add(key)
          reportSave(takeReport(key), false)
        }
      } else if (local !== null && !meta.fresh.includes(key)) {
        forget(key)
        meta.pending = [...meta.pending, key]
      }
    }
    if (conflicts.size > 0) setStatus('conflict')
  } else {
    setStatus('offline')
  }
  for (const key of STORE_KEYS) if (storage.getItem(key) === null && !meta.fresh.includes(key)) meta.fresh = [...meta.fresh, key]
  saveMeta()
  if (remote) await flush()

  return {
    storage: {
      getItem: (key) => storage.getItem(key),
      setItem(key, value) {
        const previous = storage.getItem(key)
        storage.setItem(key, value)
        if (!isStoreKey(key) || previous === value) return
        if (meta.fresh.includes(key)) {
          if (previous === null) return
          meta.fresh = meta.fresh.filter((k) => k !== key)
        }
        markPending(key)
      },
      removeItem(key) {
        const changed = isStoreKey(key) && !meta.fresh.includes(key) && storage.getItem(key) !== null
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
