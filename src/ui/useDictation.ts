import { useEffect, useRef, useState } from 'react'
import { transcribe, warmUp } from '../modules/dictation/transcriber.ts'
import type { Progress } from '../modules/dictation/transcriber.ts'

type Dictation =
  | { kind: 'idle' }
  | { kind: 'starting' }
  | { kind: 'recording' }
  | { kind: 'loading'; loaded: number; total: number }
  | { kind: 'transcribing' }
  | { kind: 'error'; message: string }

const SAMPLE_RATE = 16000
const MIN_SECONDS = 0.3
const MODEL_FAILED = 'Não foi possível carregar o modelo de voz. Vê a ligação e tenta outra vez.'
const TRANSCRIBE_FAILED = 'Não foi possível transcrever. Tenta outra vez.'
const DICTATION_FAILED = 'O ditado falhou. Tenta outra vez.'
const supported = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
const holdsSpeech = (seconds: number) => seconds >= MIN_SECONDS
const mb = (bytes: number) => Math.round(bytes / 1e6)

function statusText(d: Dictation): string {
  switch (d.kind) {
    case 'idle': return ''
    case 'starting': return ''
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
    void ctx.close().catch((error: unknown) => console.error('Dictation could not close the audio context', error))
  }
}

const settle = <T>(work: Promise<T>): Promise<PromiseSettledResult<T>> =>
  work.then((value) => ({ status: 'fulfilled', value }), (reason: unknown) => ({ status: 'rejected', reason }))

export function useDictation(onText: (text: string) => void) {
  const [state, setState] = useState<Dictation>({ kind: 'idle' })
  const latest = useRef(onText)
  useEffect(() => { latest.current = onText })
  const recorder = useRef<MediaRecorder | null>(null)
  const mounted = useRef(false)
  const cutOff = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const r = recorder.current
      if (r && r.state !== 'inactive') {
        cutOff.current = true
        r.stop()
      }
      r?.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const show = (next: Dictation) => { if (mounted.current) setState(next) }

  async function dictate() {
    show({ kind: 'starting' })
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      show({ kind: 'error', message: 'Sem acesso ao microfone.' })
      return
    }
    if (!mounted.current) return stream.getTracks().forEach((t) => t.stop())
    let progress: Progress = { loaded: 0, total: 0 }
    let loading = false
    const warmed = settle(warmUp((p) => {
      progress = p
      if (loading) show({ kind: 'loading', ...p })
    }))
    const chunks: Blob[] = []
    let seconds = 0
    try {
      const r = new MediaRecorder(stream)
      recorder.current = r
      r.ondataavailable = (e) => chunks.push(e.data)
      const stopped = new Promise<void>((resolve) => { r.onstop = () => resolve() })
      r.start()
      const started = performance.now()
      show({ kind: 'recording' })
      await stopped
      seconds = (performance.now() - started) / 1000
    } finally {
      stream.getTracks().forEach((t) => t.stop())
      recorder.current = null
    }
    if (cutOff.current) return
    const recorded = new Blob(chunks, { type: chunks[0]?.type })
    if (!holdsSpeech(seconds) || recorded.size === 0) return show({ kind: 'idle' })
    loading = true
    show({ kind: 'loading', ...progress })
    const fail = (label: string, error: unknown, message: string) => {
      console.error(label, error)
      show({ kind: 'error', message })
    }
    const audio = await settle(decode(recorded))
    if (audio.status === 'fulfilled' && !holdsSpeech(audio.value.length / SAMPLE_RATE)) {
      loading = false
      return show({ kind: 'idle' })
    }
    const model = await warmed
    if (model.status === 'rejected') return fail('Dictation could not load the speech model', model.reason, MODEL_FAILED)
    if (audio.status === 'rejected') return fail('Dictation could not decode the recording', audio.reason, TRANSCRIBE_FAILED)
    show({ kind: 'transcribing' })
    let text: string
    try {
      text = await transcribe(audio.value)
    } catch (error) {
      return fail('Dictation could not transcribe the recording', error, TRANSCRIBE_FAILED)
    }
    show({ kind: 'idle' })
    latest.current(text)
  }

  return {
    supported,
    recording: state.kind === 'recording',
    busy: state.kind === 'starting' || state.kind === 'loading' || state.kind === 'transcribing',
    failed: state.kind === 'error',
    state: state.kind,
    status: statusText(state),
    toggle: () => {
      if (state.kind === 'recording') recorder.current?.stop()
      else void dictate().catch((error: unknown) => {
        console.error('Dictation failed', error)
        show({ kind: 'error', message: DICTATION_FAILED })
      })
    },
  }
}
