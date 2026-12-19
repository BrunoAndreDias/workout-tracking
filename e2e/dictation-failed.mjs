import { chromium } from 'playwright'
import { appUrl, assert, dictationSettled, failWhisperDownload, FAKE_MIC_ARGS, holdRecording, micIsReleased, openFresh, openPage, SHOTS, tapMic, trackMicStreams, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()

const browser = await chromium.launch({ args: FAKE_MIC_ARGS })
const { page, expected, noErrors } = await openPage(browser, { permissions: ['microphone'], expectErrors: [/Dictation could not load the speech model/, /Dictation failed/], mobile: false, today: REAL_CLOCK })
await failWhisperDownload(page.context())
await openFresh(page, URL + '#treino')

await page.getByRole('button', { name: 'Treino livre' }).click()
const field = page.getByLabel('Notas do treino', { exact: true }).locator('xpath=..')
await tapMic(field)
assert(await dictationSettled(field) === 'idle', 'a tap too short to hold speech ends idle')
assert(await page.getByRole('alert').count() === 0, 'a tap too short to hold speech says nothing, even when the model failed to load')
await field.getByRole('button', { name: 'Ditar nota' }).click()
await holdRecording(field, 500)
await page.getByRole('button', { name: 'Parar ditado' }).click()
const status = page.getByRole('alert').filter({ hasText: 'Não foi possível carregar o modelo de voz. Vê a ligação e tenta outra vez.' })
await status.waitFor()
assert(await status.count() === 1, 'a failed model download says so, not that the transcription failed')
await page.screenshot({ path: `${SHOTS}/dictation-model-failed.png`, fullPage: true })

await trackMicStreams(page)
await page.evaluate(() => {
  window.MediaRecorder = class { constructor() { throw new Error('e2e: recorder refused') } }
})
await field.getByRole('button', { name: 'Ditar nota' }).click()
await page.waitForFunction(() => window.e2eStreams.length === 1)
assert(await dictationSettled(field) === 'error', 'a recorder that cannot start ends in the failed state, not as a quiet idle')
const failed = page.getByRole('alert').filter({ hasText: 'O ditado falhou. Tenta outra vez.' })
assert(await failed.count() === 1, 'and says the dictation failed')
assert(await micIsReleased(page), 'and it has closed the microphone by the time it is idle')
assert(await field.getByRole('button', { name: 'Ditar nota' }).isEnabled(), 'and the mic can be tapped again')

noErrors()
assert(expected.length === 2, 'each failure is logged once')
await browser.close()
