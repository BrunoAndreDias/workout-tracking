import { useCallback, useState } from 'react'

export function useCrashOnThrow<A>(change: (action: A) => void): (action: A) => void {
  const [, crash] = useState<null>(null)
  return useCallback(
    (action: A) => {
      try {
        change(action)
      } catch (error) {
        crash(() => {
          throw error
        })
      }
    },
    [change],
  )
}
