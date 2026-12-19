import { useEffect, useState } from 'react'
import { nextChangeAt, restView } from '../modules/rest-timer/restTimer.ts'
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

export function useRestView(rest: Rest | null) {
  const now = Math.max(useRestClock(rest), rest?.startedAt ?? 0)
  const shown = rest && restView(rest, now)
  return { now, view: shown?.phase === 'gone' ? null : shown }
}
