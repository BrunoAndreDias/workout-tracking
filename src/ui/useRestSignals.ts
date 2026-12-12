import { useEffect, useState } from 'react'
import { isRecord } from '../domain/records.ts'
import { restSignals } from '../modules/rest-timer/restSignals.ts'
import type { RestDevice } from '../modules/rest-timer/restSignals.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'

function audioSession(): Record<string, unknown> | null {
  if (!('audioSession' in navigator)) return null
  const session = navigator.audioSession
  return isRecord(session) ? session : null
}

const browserDevice = (): RestDevice => ({
  audio: () => new AudioContext(),
  audioSession: audioSession(),
  wakeLock: 'wakeLock' in navigator ? navigator.wakeLock : null,
  visible: () => document.visibilityState === 'visible',
  now: () => Date.now(),
  after: (ms, run) => {
    const timer = setTimeout(run, ms)
    return () => clearTimeout(timer)
  },
})

export function useRestSignals(rest: Rest | null, sound: boolean, gone: () => void): () => void {
  const [signals] = useState(() => restSignals(browserDevice(), gone))
  useEffect(() => signals.follow(rest, sound), [signals, rest, sound])
  useEffect(() => {
    const shown = () => {
      if (document.visibilityState === 'visible') signals.shown()
    }
    document.addEventListener('visibilitychange', shown)
    return () => document.removeEventListener('visibilitychange', shown)
  }, [signals])
  const resting = rest !== null
  useEffect(() => {
    if (!resting) return
    const tap = () => signals.unlock()
    document.addEventListener('pointerup', tap)
    document.addEventListener('keydown', tap)
    return () => {
      document.removeEventListener('pointerup', tap)
      document.removeEventListener('keydown', tap)
    }
  }, [signals, resting])
  return signals.unlock
}
