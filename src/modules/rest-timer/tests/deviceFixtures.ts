import type { RestDevice } from '../restSignals.ts'

interface Timer {
  readonly at: number
  readonly run: () => void
}

interface Options {
  readonly wakeLock: 'yes' | 'none' | 'refused'
  readonly audioSession: boolean
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

export function fakeDevice(start: number, { wakeLock = 'yes', audioSession = true }: Partial<Options> = {}) {
  let now = start
  let timers: Timer[] = []
  let visible = true
  let tones = 0
  let contexts = 0
  let resumes = 0
  let requests = 0
  const held = new Set<{ released: boolean; release: () => Promise<void> }>()
  const session = audioSession ? { type: 'auto' } : null

  const audio = () => {
    contexts++
    const context = {
      state: 'suspended',
      currentTime: 0,
      destination: {},
      resume: () => {
        resumes++
        context.state = 'running'
        return Promise.resolve()
      },
      createOscillator: () => ({ frequency: { value: 0 }, connect: (to: unknown) => to, start: () => void tones++, stop: () => undefined }),
      createGain: () => ({ gain: { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined }, connect: (to: unknown) => to }),
    }
    return context
  }

  const lock = {
    request: (type: 'screen') => {
      requests++
      if (wakeLock === 'refused') return Promise.reject(new DOMException(`${type} wake lock refused`, 'NotAllowedError'))
      const sentinel = {
        released: false,
        release: () => {
          sentinel.released = true
          held.delete(sentinel)
          return Promise.resolve()
        },
      }
      held.add(sentinel)
      return Promise.resolve(sentinel)
    },
  }

  const device: RestDevice = {
    audio,
    audioSession: session,
    wakeLock: wakeLock === 'none' ? null : lock,
    visible: () => visible,
    now: () => now,
    after: (ms, run) => {
      const timer = { at: now + ms, run }
      timers.push(timer)
      return () => {
        timers = timers.filter((t) => t !== timer)
      }
    },
  }

  return {
    ...device,
    runFor(ms: number) {
      const until = now + ms
      for (;;) {
        const due = timers.filter((t) => t.at <= until).sort((a, b) => a.at - b.at)[0]
        if (!due) break
        timers = timers.filter((t) => t !== due)
        now = due.at
        due.run()
      }
      now = until
    },
    sleepFor(ms: number) {
      now += ms
      const due = timers.filter((t) => t.at <= now)
      timers = timers.filter((t) => t.at > now)
      for (const t of due) t.run()
    },
    hide() {
      visible = false
      for (const sentinel of held) void sentinel.release()
    },
    show() {
      visible = true
    },
    settle,
    tones: () => tones,
    contexts: () => contexts,
    resumes: () => resumes,
    sessionType: () => session?.type ?? null,
    requests: () => requests,
    held: () => held.size,
  }
}
