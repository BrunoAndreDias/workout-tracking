import { isWorkerResponse } from './protocol.ts'
import type { WorkerRequest } from './protocol.ts'

export type Progress = { loaded: number; total: number }

type Pending = { resolve: (text: string) => void; reject: (e: Error) => void }

let worker: Worker | undefined
let ready: Promise<void> | undefined
let settleReady: { resolve: () => void; reject: (e: Error) => void } | undefined
let nextId = 0
const pending = new Map<number, Pending>()
const progressListeners = new Set<(p: Progress) => void>()

function start(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' })
  worker.addEventListener('message', (e: MessageEvent<unknown>) => {
    const m = e.data
    if (!isWorkerResponse(m)) return console.error('Speech model worker sent a message the app does not know', m)
    switch (m.type) {
      case 'progress':
        progressListeners.forEach((l) => l(m))
        return
      case 'ready':
        settleReady?.resolve()
        return
      case 'result':
        pending.get(m.id)?.resolve(m.text)
        pending.delete(m.id)
        return
      case 'error':
        if (m.id === undefined) {
          settleReady?.reject(new Error(m.message))
          ready = undefined
          return
        }
        pending.get(m.id)?.reject(new Error(m.message))
        pending.delete(m.id)
        return
    }
  })
  worker.addEventListener('error', (e) => {
    const err = new Error(e.message || 'Speech model worker crashed')
    settleReady?.reject(err)
    pending.forEach((p) => p.reject(err))
    pending.clear()
    worker?.terminate()
    worker = undefined
    ready = undefined
  })
  return worker
}

const post = (message: WorkerRequest, transfer: Transferable[] = []) => start().postMessage(message, transfer)

export function warmUp(onProgress: (p: Progress) => void): Promise<void> {
  progressListeners.add(onProgress)
  if (!ready) {
    ready = new Promise<void>((resolve, reject) => { settleReady = { resolve, reject } })
    post({ type: 'warmUp' })
  }
  return ready.finally(() => progressListeners.delete(onProgress))
}

export function transcribe(audio: Float32Array): Promise<string> {
  const id = nextId++
  return new Promise<string>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    post({ type: 'transcribe', id, audio }, [audio.buffer])
  })
}
