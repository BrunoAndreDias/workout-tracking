import type { SyncStatus } from './status.ts'

export type Connection =
  | { readonly kind: 'opening' }
  | { readonly kind: 'connected'; readonly reconciled: boolean }
  | { readonly kind: 'unreachable'; readonly reconciled: boolean }
  | { readonly kind: 'broken'; readonly reconciled: boolean }

export type Reach = 'listed' | 'answered' | 'unreachable' | 'broken'

export const OPENING: Connection = { kind: 'opening' }

export const isReconciled = (connection: Connection): boolean => connection.kind !== 'opening' && connection.reconciled

export function connectionStep(connection: Connection, reach: Reach): Connection {
  const reconciled = isReconciled(connection)
  switch (reach) {
    case 'listed':
      return { kind: 'connected', reconciled: true }
    case 'answered':
      return { kind: 'connected', reconciled }
    case 'unreachable':
      return { kind: 'unreachable', reconciled }
    case 'broken':
      return { kind: 'broken', reconciled }
  }
}

export function connectionStatus(connection: Connection): SyncStatus {
  switch (connection.kind) {
    case 'opening':
    case 'connected':
      return 'connected'
    case 'unreachable':
      return 'offline'
    case 'broken':
      return 'broken'
  }
}
