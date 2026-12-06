import { chromium } from 'playwright'
import { appUrl, assert, failWhisperDownload, FAKE_MIC_ARGS, openFresh, openPage, SHOTS, tapMic } from './_driver.mjs'
const URL = appUrl()

const browser = await chromium.launch({ args: FAKE_MIC_ARGS })
const { page, expected, noErrors } = await openPage(browser, { permissions: ['microphone'], expectErrors: [/Dictation could not load the speech model/, /Dictation failed/] })
await failWhisperDownload(page.context())
await openFresh(page, URL + '#treino')

await page.getByRole('button', { name: 'Treino livre' }).click()
const field = page.getByLabel('Notas do treino', { exact: true }).locator('xpath=..')
await tapMic(field)
await field.getByRole('button', { name: 'Ditar nota' }).waitFor()
await page.waitForTimeout(1000)
assert(await page.getByRole('alert').count() === 0, 'a tap too short to hold speech says nothing, even when the model failed to load')
await field.getByRole('button', { name: 'Ditar nota' }).click()
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'Parar ditado' }).click()
const status = page.getByRole('alert').filter({ hasText: 'Não foi possível carregar o modelo de voz. Vê a ligação e tenta outra vez.' })
await status.waitFor()
assert(await status.count() === 1, 'a failed model download says so, not that the transcription failed')
await page.screenshot({ path: `${SHOTS}/dictation-model-failed.png`, fullPage: true })

await page.evaluate(() => {
  const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  window.e2eStreams = []
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const stream = await ask(constraints)
    window.e2eStreams.push(stream)
    return stream
  }
  window.MediaRecorder = class { constructor() { throw new Error('e2e: recorder refused') } }
})
await field.getByRole('button', { name: 'Ditar nota' }).click()
await page.waitForFunction(() => window.e2eStreams.length === 1)
await page.waitForTimeout(500)
assert(await page.evaluate(() => window.e2eStreams[0].getTracks().every((t) => t.readyState === 'ended')), 'a recorder that cannot start leaves no microphone open')

noErrors()
assert(expected.length === 2, 'each failure is logged once')
await browser.close()
