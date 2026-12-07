import { pipeline } from '@huggingface/transformers'
import type { AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'
import { isWorkerRequest } from './protocol.ts'
import type { WorkerRequest, WorkerResponse } from './protocol.ts'

const send = (message: WorkerResponse) => self.postMessage(message)

let loading: Promise<AutomaticSpeechRecognitionPipeline> | undefined

function load() {
  const files = new Map<string, { loaded: number; total: number }>()
  loading ??= pipeline('automatic-speech-recognition', 'onnx-community/whisper-small', {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p) => {
      if (p.status !== 'progress' || !p.total) return
      files.set(p.file, { loaded: p.loaded, total: p.total })
      let loaded = 0
      let total = 0
      for (const f of files.values()) { loaded += f.loaded; total += f.total }
      send({ type: 'progress', loaded, total })
    },
  }).catch((e) => {
    loading = undefined
    throw e
  })
  return loading
}

function requestId(request: WorkerRequest): number | undefined {
  switch (request.type) {
    case 'warmUp':
      return undefined
    case 'transcribe':
      return request.id
  }
}

const failed = (request: WorkerRequest, err: unknown) =>
  send({ type: 'error', id: requestId(request), message: err instanceof Error ? err.message : String(err) })

async function handle(request: WorkerRequest) {
  let asr: AutomaticSpeechRecognitionPipeline
  try {
    asr = await load()
  } catch (err) {
    return failed(request, err)
  }
  switch (request.type) {
    case 'warmUp':
      return send({ type: 'ready' })
    case 'transcribe':
      return transcribe(asr, request)
  }
}

async function transcribe(asr: AutomaticSpeechRecognitionPipeline, request: Extract<WorkerRequest, { type: 'transcribe' }>) {
  let out: Awaited<ReturnType<AutomaticSpeechRecognitionPipeline>>
  try {
    out = await asr(request.audio, { language: 'portuguese', task: 'transcribe', chunk_length_s: 30 })
  } catch (err) {
    return failed(request, err)
  }
  const text = Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text
  send({ type: 'result', id: request.id, text: text.trim() })
}

self.addEventListener('message', (e: MessageEvent<unknown>) => {
  const request = e.data
  if (!isWorkerRequest(request)) return console.error('Speech worker got a message it does not know', request)
  void handle(request).catch((error: unknown) => {
    console.error('Speech worker could not answer', error)
    failed(request, error)
  })
})
