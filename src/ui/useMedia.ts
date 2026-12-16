import { useSyncExternalStore } from 'react'

interface Media {
  readonly subscribe: (onChange: () => void) => () => void
  readonly matches: () => boolean
}

function media(query: string): Media {
  return {
    subscribe: (onChange) => {
      const list = matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    matches: () => matchMedia(query).matches,
  }
}

const SIDEBAR = media('(min-width: 900px)')
const ROOMY = media('(min-width: 1200px)')

export const useSidebarWidth = (): boolean => useSyncExternalStore(SIDEBAR.subscribe, SIDEBAR.matches)

export const useRoomForOpenSidebar = (): boolean => useSyncExternalStore(ROOMY.subscribe, ROOMY.matches)
