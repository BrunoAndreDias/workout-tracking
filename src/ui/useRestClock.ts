import { useEffect, useState } from 'react'
import { nextChangeAt } from '../modules/rest-timer/restTimer.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'

export function useRestClock(rest: Rest | null): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!rest) return
    let timer = 0
    const tick = () => {
      const at = Date.now()
      setNow(at)
      const next = nextChangeAt(rest, Math.max(at, rest.startedAt))
      if (next !== null) timer = window.setTimeout(tick, next - at)
    }
    tick()
    return () => clearTimeout(timer)
  }, [rest])
  return now
}
