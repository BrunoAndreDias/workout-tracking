import { chromium } from 'playwright'
import { appUrl, assert, dictationSettled, fakeWhisper, FAKE_MIC_ARGS, holdRecording, micReleased, openFresh, openPage, openWorkoutTab, readStored, trackMicStreamsOnLoad, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()

const browser = await chromium.launch({ args: FAKE_MIC_ARGS })
const { page, noErrors } = await openPage(browser, { permissions: ['microphone'], mobile: false, expectErrors: [], today: REAL_CLOCK })
const mic = await fakeWhisper(page.context())
mic.say('dois ovos')
let release
const held = new Promise((ok) => { release = ok })
let asked = 0
await page.context().route('**/__fake-whisper', async (route) => {
  asked++
  if (asked === 2) await held
  await route.fallback()
})
await trackMicStreamsOnLoad(page)
await page.addInitScript(() => {
  window.e2eResults = 0
  const AppWorker = window.Worker
  window.Worker = class extends AppWorker {
    addEventListener(type, listener, options) {
      super.addEventListener(type, listener, options)
      if (type === 'message') super.addEventListener('message', (e) => { if (e.data?.type === 'result') window.e2eResults++ })
    }
  }
})
await openFresh(page, URL + '#treino')

await page.getByRole('button', { name: 'Treino livre' }).click()
const notes = page.getByLabel('Notas do treino', { exact: true })
const field = notes.locator('xpath=..')
const dictateButton = () => field.getByRole('button', { name: 'Ditar nota' })
await notes.fill('Bom treino.')

await dictateButton().click()
await holdRecording(field, 500)
await openWorkoutTab(page, 'Material')
await micReleased(page)
await openWorkoutTab(page, 'Registo')
await dictationSettled(field)
assert(await notes.inputValue() === 'Bom treino.', 'leaving the note while recording drops the recording')

await dictateButton().click()
await holdRecording(field, 500)
await page.getByRole('button', { name: 'Parar ditado' }).click()
await page.waitForFunction(() => document.querySelector('[aria-label="Notas do treino"]').value.length > 12)
await dictationSettled(field)
assert(await notes.inputValue() === 'Bom treino. dois ovos', 'a dictation appends its text')
assert(asked === 1, 'a recording dropped before its stop is never transcribed')

await dictateButton().click()
await holdRecording(field, 500)
await page.getByRole('button', { name: 'Parar ditado' }).click()
await page.locator('.dictate-status').filter({ hasText: 'A transcrever…' }).waitFor()
await openWorkoutTab(page, 'Material')
release()
await page.waitForFunction(() => window.e2eResults === 2)
await openWorkoutTab(page, 'Registo')
await dictationSettled(field)
assert(await notes.inputValue() === 'Bom treino. dois ovos dois ovos', 'leaving the note while it transcribes still appends the text')
assert((await readStored(page)).workoutSessions.sessions[0].note.text === 'Bom treino. dois ovos dois ovos', 'and the stored note has both dictations')

await page.evaluate(() => { window.e2eHoldMic = true })
await dictateButton().click()
await page.waitForFunction(() => typeof window.e2eReleaseMic === 'function')
assert(await field.locator('.dictate-btn').getAttribute('data-state') === 'starting', 'the button says starting while the microphone is asked for')
assert(await dictateButton().isDisabled(), 'and a second tap cannot ask for a second microphone')
await openWorkoutTab(page, 'Material')
await page.evaluate(() => window.e2eReleaseMic())
await micReleased(page)
assert(await page.evaluate(() => window.e2eStreams.length) === 4, 'leaving the note while the microphone is still being asked for closes the microphone it opens')
await openWorkoutTab(page, 'Registo')
await dictationSettled(field)
assert(await notes.inputValue() === 'Bom treino. dois ovos dois ovos', 'no dropped recording has changed the note by the end')
assert(asked === 2, 'and only the two recordings that reached their stop were transcribed')

noErrors()
await browser.close()
