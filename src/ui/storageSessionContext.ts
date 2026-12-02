import { createContext, useContext } from 'react'
import type { StorageSession } from '../domain/storageSession.ts'

export const StorageSessionContext = createContext<StorageSession | null>(null)

export function useStorageSession(): StorageSession {
  const session = useContext(StorageSessionContext)
  if (!session) throw new Error('useStorageSession must be used inside a StorageSessionContext provider')
  return session
}
