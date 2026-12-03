import { useEffect, useRef, useState } from 'react'
import { transcribe, warmUp } from './transcriber.ts'
import type { Progress } from './transcriber.ts'

type Dictation =
  | { kind: 'idle' }
  | { kind: 'recording' }
  | { kind: 'loading'; loaded: number; total: number }
  | { kind: 'transcribing' }
  | { kind: 'error'; message: string }

const SAMPLE_RATE = 16000
const MODEL_FAILED = 'Não foi possível carregar o modelo de voz. Vê a ligação e tenta outra vez.'
const TRANSCRIBE_FAILED = 'Não foi possível transcrever. Tenta outra vez.'
const supported = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
const mb = (bytes: number) => Math.round(bytes / 1e6)

function statusText(d: Dictation): string {
  switch (d.kind) {
    case 'idle': return ''
    case 'recording': return 'A ouvir…'
    case 'loading': return d.total > 0 ? `A descarregar o modelo de voz: ${mb(d.loaded)} / ${mb(d.total)} MB (só da primeira vez)` : 'A preparar o modelo de voz…'
    case 'transcribing': return 'A transcrever…'
    case 'error': return d.message
  }
}

async function decode(blob: Blob): Promise<Float32Array> {
  const ctx = new AudioContext({ sampleRate: SAMPLE_RATE })
  try {
    return (await ctx.decodeAudioData(await blob.arrayBuffer())).getChannelData(0)
  } finally {
    void ctx.close()
  }
}

/** Records until `toggle` is called again, transcribes on the device and hands the text to `onText`. */
export function useDictation(onText: (text: string) => void) {
  const [state, setState] = useState<Dictation>({ kind: 'idle' })
  const latest = useRef(onText)
  useEffect(() => { latest.current = onText })
  const recorder = useRef<MediaRecorder | null>(null)

  useEffect(() => () => {
    // A field closed mid-recording must not leave the microphone on.
    const r = recorder.current
    if (r && r.state !== 'inactive') { r.onstop = null; r.stop() }
    r?.stream.getTracks().forEach((t) => t.stop())
  }, [])

  async function start() {
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setState({ kind: 'error', message: 'Sem acesso ao microfone.' })
      return
    }
    const chunks: Blob[] = []
    const r = new MediaRecorder(stream)
    recorder.current = r
    r.ondataavailable = (e) => chunks.push(e.data)

    // Loading overlaps with the user talking; only what is left after they stop is shown.
    let progress: Progress = { loaded: 0, total: 0 }
    let stopped = false
    const warm = warmUp((p) => {
      progress = p
      if (stopped) setState({ kind: 'loading', ...p })
    })
    warm.catch(() => {})

    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop())
      recorder.current = null
      stopped = true
      setState({ kind: 'loading', ...progress })
      const fail = (label: string, error: unknown, message: string) => {
        console.error(label, error)
        setState({ kind: 'error', message })
      }
      const [audio, model] = await Promise.allSettled([decode(new Blob(chunks, { type: chunks[0]?.type })), warm])
      if (model.status === 'rejected') return fail('Dictation could not load the speech model', model.reason, MODEL_FAILED)
      if (audio.status === 'rejected') return fail('Dictation could not decode the recording', audio.reason, TRANSCRIBE_FAILED)
      let text: string
      try {
        setState({ kind: 'transcribing' })
        text = await transcribe(audio.value)
      } catch (error) {
        return fail('Dictation could not transcribe the recording', error, TRANSCRIBE_FAILED)
      }
      setState({ kind: 'idle' })
      latest.current(text)
    }
    r.start()
    setState({ kind: 'recording' })
  }

  return {
    supported,
    recording: state.kind === 'recording',
    busy: state.kind === 'loading' || state.kind === 'transcribing',
    failed: state.kind === 'error',
    status: statusText(state),
    toggle: () => (state.kind === 'recording' ? recorder.current?.stop() : void start()),
  }
}
