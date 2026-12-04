import { chromium } from 'playwright'
import { appUrl, assert, fakeWhisper, FAKE_MIC_ARGS, openFresh, openPage, openWorkoutTab, readStored } from './_driver.mjs'
const URL = appUrl()

const browser = await chromium.launch({ args: FAKE_MIC_ARGS })
const { page, noErrors } = await openPage(browser, { permissions: ['microphone'] })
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
await page.addInitScript(() => {
  const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  window.e2eStreams = []
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const stream = await ask(constraints)
    window.e2eStreams.push(stream)
    if (window.e2eHoldMic) await new Promise((ok) => { window.e2eReleaseMic = ok })
    return stream
  }
})
await openFresh(page, URL + '#treino')

await page.getByRole('button', { name: 'Treino livre' }).click()
const notes = page.getByLabel('Notas do treino', { exact: true })
const dictateButton = () => notes.locator('xpath=..').getByRole('button', { name: 'Ditar nota' })
await notes.fill('Bom treino.')

await dictateButton().click()
await page.getByRole('button', { name: 'Parar ditado' }).waitFor()
await page.waitForTimeout(1000)
await openWorkoutTab(page, 'Material')
await openWorkoutTab(page, 'Registo')
await dictateButton().waitFor()
await page.waitForTimeout(500)
assert(await notes.inputValue() === 'Bom treino.', 'leaving the note while recording drops the recording')
assert(asked === 0, 'a recording dropped before its stop is never transcribed')

await dictateButton().click()
await page.waitForTimeout(1000)
await page.getByRole('button', { name: 'Parar ditado' }).click()
await page.waitForFunction(() => document.querySelector('[aria-label="Notas do treino"]').value.length > 12)
assert(await notes.inputValue() === 'Bom treino. dois ovos', 'a dictation appends its text')

await dictateButton().click()
await page.waitForTimeout(1000)
await page.getByRole('button', { name: 'Parar ditado' }).click()
await page.locator('.dictate-status').filter({ hasText: 'A transcrever…' }).waitFor()
await openWorkoutTab(page, 'Material')
release()
await page.waitForTimeout(500)
await openWorkoutTab(page, 'Registo')
await dictateButton().waitFor()
assert(await notes.inputValue() === 'Bom treino. dois ovos', 'leaving the note while it transcribes drops the text')
assert((await readStored(page)).workoutSessions.sessions[0].note.text === 'Bom treino. dois ovos', 'and the stored note keeps only the first dictation')

await page.evaluate(() => { window.e2eHoldMic = true })
await dictateButton().click()
await page.waitForFunction(() => typeof window.e2eReleaseMic === 'function')
await openWorkoutTab(page, 'Material')
await page.evaluate(() => window.e2eReleaseMic())
await page.waitForTimeout(500)
assert(await page.evaluate(() => window.e2eStreams.every((s) => s.getTracks().every((t) => t.readyState === 'ended'))), 'leaving the note while the microphone is still being asked for leaves no microphone open')

noErrors()
await browser.close()
