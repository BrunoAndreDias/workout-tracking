import { createContext, useContext } from 'react'
import type { PageStorage } from '../modules/page-data/pageData.ts'

export const StorageSessionContext = createContext<PageStorage | null>(null)

export function useStorageSession(): PageStorage {
  const session = useContext(StorageSessionContext)
  if (!session) throw new Error('useStorageSession must be used inside a StorageSessionContext provider')
  return session
}
