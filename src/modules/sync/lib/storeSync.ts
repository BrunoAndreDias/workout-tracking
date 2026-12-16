import type { SyncStatus } from './status.ts'

export interface Base {
  readonly rev: number
  readonly hash: string | null
}

type ConflictCause = 'serverChanged' | 'noRoomToTake' | 'serverAhead'

export type StoreSync =
  | { readonly kind: 'unknown' }
  | { readonly kind: 'inStep'; readonly base: Base }
  | { readonly kind: 'changed'; readonly base: Base | null }
  | { readonly kind: 'sending'; readonly base: Base | null }
  | { readonly kind: 'conflict'; readonly cause: ConflictCause; readonly base: Base | null; readonly pending: boolean }
  | { readonly kind: 'refused'; readonly base: Base | null }
  | { readonly kind: 'unread'; readonly base: Base | null; readonly pending: boolean }

export type StoreEvent =
  | { readonly kind: 'edited' }
  | { readonly kind: 'sendStarted' }
  | { readonly kind: 'gone' }
  | { readonly kind: 'saved'; readonly base: Base; readonly unchanged: boolean }
  | { readonly kind: 'unsent' }
  | { readonly kind: 'serverChanged' }
  | { readonly kind: 'refused' }
  | { readonly kind: 'readRefused' }
  | { readonly kind: 'took'; readonly base: Base }
  | { readonly kind: 'noRoomToTake' }
  | { readonly kind: 'serverAhead' }
  | { readonly kind: 'serverLacks' }
  | { readonly kind: 'dropped' }

export const UNKNOWN: StoreSync = { kind: 'unknown' }

export const baseOf = (store: StoreSync): Base | null => (store.kind === 'unknown' ? null : store.base)

export function isPending(store: StoreSync): boolean {
  switch (store.kind) {
    case 'unknown':
    case 'inStep':
      return false
    case 'changed':
    case 'sending':
    case 'refused':
      return true
    case 'conflict':
    case 'unread':
      return store.pending
  }
}

export const sendable = (store: StoreSync): boolean => store.kind === 'changed'

const settled = (base: Base | null): StoreSync => (base === null ? UNKNOWN : { kind: 'inStep', base })

export const loadedStore = (base: Base | null, pending: boolean): StoreSync => (pending ? { kind: 'changed', base } : settled(base))

export function storeStatus(store: StoreSync): SyncStatus {
  if (store.kind === 'conflict') return 'conflict'
  if (store.kind === 'refused') return 'refused'
  return 'connected'
}

const mayTake = (store: StoreSync): boolean => store.kind === 'unknown' || store.kind === 'inStep' || store.kind === 'changed'

const blocked = (store: StoreSync, cause: ConflictCause): StoreSync => (mayTake(store) ? { kind: 'conflict', cause, base: baseOf(store), pending: isPending(store) } : store)

function edited(store: StoreSync): StoreSync {
  switch (store.kind) {
    case 'unknown':
    case 'inStep':
      return { kind: 'changed', base: baseOf(store) }
    case 'conflict':
    case 'unread':
      return { ...store, pending: true }
    case 'changed':
    case 'sending':
    case 'refused':
      return store
  }
}

function dropped(store: StoreSync): StoreSync {
  if (store.kind !== 'conflict') return store
  return store.cause === 'serverAhead' && !store.pending ? settled(store.base) : UNKNOWN
}

export function storeStep(store: StoreSync, event: StoreEvent): StoreSync {
  switch (event.kind) {
    case 'edited':
      return edited(store)
    case 'sendStarted':
      return store.kind === 'changed' ? { kind: 'sending', base: store.base } : store
    case 'gone':
      return store.kind === 'changed' ? settled(store.base) : store
    case 'saved':
      if (store.kind === 'unread') return { kind: 'unread', base: event.base, pending: store.pending }
      if (store.kind !== 'sending') return store
      return event.unchanged ? { kind: 'inStep', base: event.base } : { kind: 'changed', base: event.base }
    case 'unsent':
      return store.kind === 'sending' ? { kind: 'changed', base: store.base } : store
    case 'serverChanged':
      return store.kind === 'sending' ? { kind: 'conflict', cause: 'serverChanged', base: store.base, pending: true } : store
    case 'refused':
      return store.kind === 'sending' ? { kind: 'refused', base: store.base } : store
    case 'readRefused':
      return store.kind === 'unread' ? store : { kind: 'unread', base: baseOf(store), pending: isPending(store) }
    case 'took':
      return mayTake(store) ? { kind: 'inStep', base: event.base } : store
    case 'noRoomToTake':
      return blocked(store, 'noRoomToTake')
    case 'serverAhead':
      return blocked(store, 'serverAhead')
    case 'serverLacks':
      return store.kind === 'unknown' || store.kind === 'inStep' ? { kind: 'changed', base: null } : store
    case 'dropped':
      return dropped(store)
  }
}
