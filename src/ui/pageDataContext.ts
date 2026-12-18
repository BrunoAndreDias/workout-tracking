import { createContext, useContext } from 'react'
import type { PageData } from '../modules/page-data/pageData.ts'

export const PageDataContext = createContext<PageData | null>(null)

export function usePageData(): PageData {
  const page = useContext(PageDataContext)
  if (!page) throw new Error('usePageData must be used inside a PageDataContext provider')
  return page
}
