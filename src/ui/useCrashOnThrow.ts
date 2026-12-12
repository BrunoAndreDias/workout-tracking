import { useCallback, useState } from 'react'

export function useCrashOnThrow<A, R>(change: (action: A) => R, afterThrow: R): (action: A) => R {
  const [, crash] = useState<null>(null)
  return useCallback(
    (action: A) => {
      try {
        return change(action)
      } catch (error) {
        crash(() => {
          throw error
        })
        return afterThrow
      }
    },
    [change, afterThrow],
  )
}
