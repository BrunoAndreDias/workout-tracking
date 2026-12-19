import { chromium } from 'playwright'
import { appUrl, assert, dictationSettled, fakeWhisper, FAKE_MIC_ARGS, holdRecording, openFresh, openPage, readStored, tapMic, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()

const browser = await chromium.launch({ args: FAKE_MIC_ARGS })
const { page, noErrors } = await openPage(browser, { permissions: ['microphone'], mobile: false, expectErrors: [], today: REAL_CLOCK })
const mic = await fakeWhisper(page.context())
mic.say('ruído')
await openFresh(page, URL + '#treino')

await page.getByRole('button', { name: 'Treino livre' }).click()
const notes = page.getByLabel('Notas do treino', { exact: true })
const field = notes.locator('xpath=..')
await notes.fill('Bom treino.')

async function addsNothing(what) {
  assert(await dictationSettled(field) === 'idle', `${what} ends idle`)
  assert(await page.getByRole('alert').count() === 0, `${what} shows no error`)
  assert(await field.locator('.dictate-status').textContent() === '', `${what} goes back to idle`)
  assert(await notes.inputValue() === 'Bom treino.', `${what} leaves the note unchanged`)
  assert(mic.asked() === 0, `${what} is never transcribed`)
  assert((await readStored(page)).workoutSessions.sessions[0].note.text === 'Bom treino.', `${what} leaves the stored note unchanged`)
}

async function dictateFor(ms) {
  await field.getByRole('button', { name: 'Ditar nota' }).click()
  await holdRecording(field, ms)
  await field.getByRole('button', { name: 'Parar ditado' }).click()
}

await tapMic(field)
await addsNothing('a tap on the mic and straight off again')

await page.evaluate(() => {
  window.e2eRecorder = window.MediaRecorder
  window.MediaRecorder = class extends window.e2eRecorder {
    set ondataavailable(take) { super.ondataavailable = () => take({ data: new Blob([]) }) }
  }
})
await dictateFor(500)
await addsNothing('a recording with no audio data')
await page.evaluate(() => { window.MediaRecorder = window.e2eRecorder })

await page.evaluate(() => {
  window.e2eDecode = AudioContext.prototype.decodeAudioData
  AudioContext.prototype.decodeAudioData = async function () { return new AudioBuffer({ length: 1000, sampleRate: this.sampleRate }) }
})
await dictateFor(500)
await addsNothing('a recording that decodes to under 0.3 s of audio')
await page.evaluate(() => { AudioContext.prototype.decodeAudioData = window.e2eDecode })

await dictateFor(500)
await page.waitForFunction(() => document.querySelector('[aria-label="Notas do treino"]').value !== 'Bom treino.')
assert(await notes.inputValue() === 'Bom treino. ruído', 'a recording long enough to hold speech is transcribed')

noErrors()
await browser.close()
