import type { StoreAddress } from '../../storage/addresses.ts'
import type { Listing, StoreRevs } from './protocol.ts'

type Broken = { readonly kind: 'broken'; readonly status: number; readonly body: unknown }

type Offline = { readonly kind: 'offline' }

export type ListOutcome = { readonly kind: 'ok'; readonly stores: Listing } | Broken | Offline

export type SaveOutcome = { readonly kind: 'ok'; readonly rev: number } | { readonly kind: 'conflict' | 'refused' } | Broken | Offline

export interface StoreServer {
  readonly list: (held: StoreRevs) => Promise<ListOutcome>
  readonly save: (address: StoreAddress, doc: string, baseRev: number | null) => Promise<SaveOutcome>
}
