import type { Rest } from './after.ts'
import { goneAt } from './view.ts'

interface Tone {
  readonly frequency: { value: number }
  connect(to: unknown): unknown
  start(when: number): void
  stop(when: number): void
}

interface Volume {
  readonly gain: { setValueAtTime(value: number, when: number): unknown; exponentialRampToValueAtTime(value: number, when: number): unknown }
  connect(to: unknown): unknown
}

interface Audio {
  readonly state: string
  readonly currentTime: number
  readonly destination: unknown
  resume(): Promise<void>
  createOscillator(): Tone
  createGain(): Volume
}

interface WakeLockHold {
  readonly released: boolean
  release(): Promise<void>
}

export interface RestDevice {
  readonly audio: () => Audio
  readonly audioSession: { type?: unknown } | null
  readonly wakeLock: { request(type: 'screen'): Promise<WakeLockHold> } | null
  readonly visible: () => boolean
  readonly now: () => number
  readonly after: (ms: number, run: () => void) => () => void
}

interface RestSignals {
  readonly unlock: () => void
  readonly follow: (rest: Rest | null, sound: boolean) => void
  readonly shown: () => void
}

const BEEP_HZ = 880
const BEEP_S = 0.12
const BEEP_GAP_S = 0.18
const BEEPS = 3
const ENDED_WHILE_AWAY_MS = 1000

function beep(audio: Audio) {
  const start = audio.currentTime
  for (let i = 0; i < BEEPS; i++) {
    const at = start + i * BEEP_GAP_S
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.frequency.value = BEEP_HZ
    volume.gain.setValueAtTime(0.4, at)
    volume.gain.exponentialRampToValueAtTime(0.001, at + BEEP_S)
    tone.connect(volume)
    volume.connect(audio.destination)
    tone.start(at)
    tone.stop(at + BEEP_S)
  }
}

export function restSignals(device: RestDevice, gone: () => void): RestSignals {
  let audio: Audio | null = null
  let rest: Rest | null = null
  let sound = true
  let cancelTimers = () => {}
  let hold: WakeLockHold | null = null
  let asking = false

  const ready = (): Audio => {
    if (device.audioSession) device.audioSession.type = 'playback'
    audio ??= device.audio()
    if (audio.state !== 'running') void audio.resume()
    return audio
  }

  const ended = () => {
    if (rest && sound && device.visible() && device.now() - rest.endsAt < ENDED_WHILE_AWAY_MS) beep(ready())
  }

  const keepAwake = async () => {
    const lock = device.wakeLock
    if (!lock || asking || (hold && !hold.released)) return
    asking = true
    try {
      hold = await lock.request('screen')
    } catch {
      hold = null
    }
    asking = false
    if (!rest) void letSleep()
  }

  const letSleep = async () => {
    const held = hold
    hold = null
    if (held && !held.released) await held.release()
  }

  const follow = (next: Rest | null) => {
    rest = next
    cancelTimers()
    cancelTimers = () => {}
    if (!next) {
      void letSleep()
      return
    }
    const now = device.now()
    const cancelEnd = next.endsAt >= now ? device.after(next.endsAt - now, ended) : () => {}
    const cancelGone = device.after(Math.max(0, goneAt(next) - now), () => {
      follow(null)
      gone()
    })
    cancelTimers = () => {
      cancelEnd()
      cancelGone()
    }
    void keepAwake()
  }

  return {
    unlock: () => void ready(),
    follow: (next, nextSound) => {
      sound = nextSound
      if (next !== rest) follow(next)
    },
    shown: () => {
      if (rest) void keepAwake()
    },
  }
}
