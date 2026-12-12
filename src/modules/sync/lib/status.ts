const ANY = ['connected', 'offline', 'broken', 'refused', 'failed', 'conflict'] as const

export type SyncStatus = (typeof ANY)[number]

export type RetryPace = 'offline' | 'broken'

type Step = { readonly status: SyncStatus; readonly changed: boolean; readonly retry: RetryPace | null }

const RANK: Record<SyncStatus, number> = { connected: 0, offline: 1, broken: 2, refused: 3, failed: 4, conflict: 5 }

const FOLLOWS: Record<SyncStatus, readonly SyncStatus[]> = {
  connected: ANY,
  offline: ANY,
  broken: ANY,
  refused: ['failed', 'conflict'],
  failed: ['conflict'],
  conflict: [],
}

const RETRY: Record<SyncStatus, RetryPace | null> = { connected: null, offline: 'offline', broken: 'broken', refused: null, failed: null, conflict: null }

export const worst = (statuses: readonly SyncStatus[]): SyncStatus => statuses.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'connected')

export const belowBroken = (status: SyncStatus): boolean => RANK[status] < RANK.broken

export function step(current: SyncStatus, next: SyncStatus): Step | null {
  if (!FOLLOWS[current].includes(next)) return null
  return { status: next, changed: next !== current, retry: RETRY[next] }
}
