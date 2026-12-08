import { isRecord } from '../../../domain/records.ts'
import { isStoreAddress } from '../../storage/addresses.ts'
import type { StoreAddress } from '../../storage/addresses.ts'

export interface Stored {
  readonly doc: string
  readonly rev: number
}

interface PutBody {
  readonly doc: string
  readonly baseRev: number | null
}

export interface PutReply {
  readonly rev: number
}

interface CurrentReply {
  readonly doc: string | null
  readonly rev: number
}

export type StoreList = Partial<Record<StoreAddress, Stored>>

type StoreListReply = Partial<Record<StoreAddress, Stored | PutReply>>

export type StoreRevs = Partial<Record<StoreAddress, number>>

type Listed = { readonly kind: 'doc'; readonly doc: string; readonly rev: number } | { readonly kind: 'unchanged'; readonly rev: number }

export type Listing = Partial<Record<StoreAddress, Listed>>

const STORES_PATH = '/api/stores'

export const storePath = (address?: StoreAddress): string => (address === undefined ? STORES_PATH : `${STORES_PATH}/${encodeURIComponent(address)}`)

export const currentReply = (stored: Stored | null): CurrentReply => stored ?? { doc: null, rev: 0 }

export const isRev = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 1

export function formatHave(revs: StoreRevs): string {
  return Object.entries(revs)
    .map(([address, rev]) => `${address}:${rev}`)
    .join(',')
}

export function parseHave(text: string | null): StoreRevs {
  const revs: StoreRevs = {}
  for (const pair of (text ?? '').split(',')) {
    const at = pair.lastIndexOf(':')
    const address = pair.slice(0, at)
    const rev = Number(pair.slice(at + 1))
    if (isStoreAddress(address) && isRev(rev)) revs[address] = rev
  }
  return revs
}

const NOT_JSON = Symbol('not JSON')

function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return NOT_JSON
  }
}

export const putBody = (doc: string, baseRev: number | null): string => JSON.stringify({ doc, baseRev } satisfies PutBody)

export function parsePut(text: string): PutBody | null {
  const body = parseJsonText(text)
  if (!isRecord(body)) return null
  const { doc, baseRev } = body
  if (typeof doc !== 'string' || (baseRev !== null && !isRev(baseRev))) return null
  if (parseJsonText(doc) === NOT_JSON) return null
  return { doc, baseRev }
}

export function parsePutReply(body: unknown): PutReply | null {
  const rev = isRecord(body) ? body.rev : undefined
  return isRev(rev) ? { rev } : null
}

export function readListReply(raw: unknown, held: StoreRevs): Listing | null {
  if (!isRecord(raw)) return null
  const listing: Listing = {}
  for (const [address, value] of Object.entries(raw)) {
    if (!isStoreAddress(address) || !isRecord(value)) continue
    const { doc, rev } = value
    if (!isRev(rev)) continue
    if (typeof doc === 'string') listing[address] = { kind: 'doc', doc, rev }
    else if (doc === undefined && held[address] === rev) listing[address] = { kind: 'unchanged', rev }
  }
  return listing
}

type PutDecision = { readonly outcome: 'write' | 'same-doc'; readonly rev: number } | { readonly outcome: 'conflict' }

export function decidePut(current: Stored | null, doc: string, baseRev: number | null): PutDecision {
  if (current && current.doc === doc) return { outcome: 'same-doc', rev: current.rev }
  if ((current?.rev ?? null) !== baseRev) return { outcome: 'conflict' }
  return { outcome: 'write', rev: (current?.rev ?? 0) + 1 }
}

export function answerList(stored: StoreList, held: StoreRevs): StoreListReply {
  return Object.fromEntries(Object.entries(stored).map(([address, s]) => [address, isStoreAddress(address) && held[address] === s.rev ? ({ rev: s.rev } satisfies PutReply) : s]))
}
