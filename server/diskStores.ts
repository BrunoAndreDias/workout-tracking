import { DatabaseSync } from 'node:sqlite'
import { isRecord } from '../src/domain/records.ts'
import { isRev } from '../src/modules/store-server/serverRules.ts'

interface DiskStore {
  readonly key: string
  readonly doc: string
  readonly rev: number
  readonly updatedAt: string
}

interface DiskSnapshot {
  readonly day: string
  readonly key: string
  readonly doc: string
}

interface DiskStores {
  readonly stores: readonly DiskStore[]
  readonly snapshots: readonly DiskSnapshot[]
}

function toDiskStore(row: unknown): DiskStore {
  if (isRecord(row) && typeof row.key === 'string' && typeof row.doc === 'string' && isRev(row.rev) && typeof row.updated_at === 'string') {
    return { key: row.key, doc: row.doc, rev: row.rev, updatedAt: row.updated_at }
  }
  throw new Error('a stores row is not { key, doc, rev, updated_at }')
}

function toDiskSnapshot(row: unknown): DiskSnapshot {
  if (isRecord(row) && typeof row.day === 'string' && typeof row.key === 'string' && typeof row.doc === 'string') {
    return { day: row.day, key: row.key, doc: row.doc }
  }
  throw new Error('a snapshots row is not { day, key, doc }')
}

export function readDiskStores(path: string): DiskStores {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    return {
      stores: db.prepare('SELECT key, doc, rev, updated_at FROM stores ORDER BY key').all().map(toDiskStore),
      snapshots: db.prepare('SELECT day, key, doc FROM snapshots ORDER BY day, key').all().map(toDiskSnapshot),
    }
  } finally {
    db.close()
  }
}
