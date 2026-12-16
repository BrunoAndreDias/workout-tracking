export type SyncStatus = 'connected' | 'offline' | 'broken' | 'refused' | 'failed' | 'conflict'

export type RetryPace = 'offline' | 'broken'

const RANK: Record<SyncStatus, number> = { connected: 0, offline: 1, broken: 2, refused: 3, failed: 4, conflict: 5 }

const RETRY: Record<SyncStatus, RetryPace | null> = { connected: null, offline: 'offline', broken: 'broken', refused: null, failed: null, conflict: null }

export const worst = (statuses: readonly SyncStatus[]): SyncStatus => statuses.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'connected')

export const retryPace = (status: SyncStatus): RetryPace | null => RETRY[status]
