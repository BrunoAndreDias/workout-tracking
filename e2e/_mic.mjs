import { CROSS_ORIGIN_ISOLATION } from '../server/static.ts'

const FAKE_WHISPER = `self.onmessage = async ({ data }) => {
  if (data.type === 'warmUp') self.postMessage({ type: 'ready' })
  if (data.type === 'transcribe') self.postMessage({ type: 'result', id: data.id, text: await (await fetch('/__fake-whisper')).text() })
}`

export const FAKE_MIC_ARGS = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']

export async function fakeWhisper(context) {
  let text = ''
  let asked = 0
  await context.route('**/whisper.worker.ts*', (route) => route.fulfill({ headers: CROSS_ORIGIN_ISOLATION, contentType: 'text/javascript', body: FAKE_WHISPER }))
  await context.route('**/__fake-whisper', (route) => {
    asked++
    return route.fulfill({ contentType: 'text/plain; charset=utf-8', body: text })
  })
  return { say: (said) => { text = said }, asked: () => asked }
}

export const tapMic = (field) => field.evaluate((box) => new Promise((stopped) => {
  box.querySelector('button[aria-label="Ditar nota"]').click()
  const tap = setInterval(() => {
    const stop = box.querySelector('button[aria-label="Parar ditado"]')
    if (!stop) return
    clearInterval(tap)
    stop.click()
    stopped()
  }, 1)
}))

export async function dictationSettled(field) {
  const settled = field.locator('.dictate-btn[data-state="idle"], .dictate-btn[data-state="error"]')
  await settled.waitFor()
  return settled.getAttribute('data-state')
}

export async function holdRecording(field, ms) {
  await field.locator('.dictate-btn[data-state="recording"]').waitFor()
  await field.page().waitForTimeout(ms)
}

const MIC_RELEASED = () => window.e2eStreams.every((s) => s.getTracks().every((t) => t.readyState === 'ended'))

export const micReleased = (page) => page.waitForFunction(MIC_RELEASED)

export const micIsReleased = (page) => page.evaluate(MIC_RELEASED)

const WATCH_MIC = () => {
  const level = { heard: false, lastLoud: 0 }
  window.__mic = level
  const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const stream = await getUserMedia(constraints)
    const ctx = new AudioContext()
    const analyser = ctx.createAnalyser()
    ctx.createMediaStreamSource(stream).connect(analyser)
    const samples = new Float32Array(analyser.fftSize)
    setInterval(() => {
      analyser.getFloatTimeDomainData(samples)
      if (samples.some((v) => Math.abs(v) > 0.01)) { level.heard = true; level.lastLoud = performance.now() }
    }, 50)
    return stream
  }
}

export const watchMic = (page) => page.addInitScript(WATCH_MIC)

const TRACK_MIC = () => {
  const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  window.e2eStreams = []
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const stream = await ask(constraints)
    window.e2eStreams.push(stream)
    if (window.e2eHoldMic) await new Promise((ok) => { window.e2eReleaseMic = ok })
    return stream
  }
}

export const trackMicStreams = (page) => page.evaluate(TRACK_MIC)

export const trackMicStreamsOnLoad = (page) => page.addInitScript(TRACK_MIC)

export const recordPastTheClipsSpeech = (page) =>
  page.waitForFunction(() => window.__mic.heard && performance.now() - window.__mic.lastLoud > 1500, null, { polling: 250, timeout: 60_000 })

export async function failWhisperDownload(context) {
  const body = `self.onmessage = ({ data }) => { if (data.type === 'warmUp') self.postMessage({ type: 'error', message: 'e2e: model download failed' }) }`
  await context.route('**/whisper.worker.ts*', (route) => route.fulfill({ headers: CROSS_ORIGIN_ISOLATION, contentType: 'text/javascript', body }))
}
