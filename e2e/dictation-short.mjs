import { chromium } from 'playwright'
import { appUrl, assert, fakeWhisper, FAKE_MIC_ARGS, openFresh, openPage, readStored } from './_driver.mjs'
const URL = appUrl()

const browser = await chromium.launch({ args: FAKE_MIC_ARGS })
const { page, noErrors } = await openPage(browser, { permissions: ['microphone'] })
const mic = await fakeWhisper(page.context())
mic.say('ruído')
let asked = 0
await page.context().route('**/__fake-whisper', async (route) => {
  asked++
  await route.fallback()
})
await openFresh(page, URL + '#treino')

await page.getByRole('button', { name: 'Treino livre' }).click()
const notes = page.getByLabel('Notas do treino', { exact: true })
await notes.fill('Bom treino.')
await page.evaluate(() => new Promise((stopped) => {
  document.querySelector('button[aria-label="Ditar nota"]').click()
  const tap = setInterval(() => {
    const stop = document.querySelector('button[aria-label="Parar ditado"]')
    if (!stop) return
    clearInterval(tap)
    stop.click()
    stopped()
  }, 1)
}))
await notes.locator('xpath=..').getByRole('button', { name: 'Ditar nota' }).waitFor()
await page.waitForTimeout(1000)
assert(await page.getByRole('alert').count() === 0, 'a tap on the mic and straight off again shows no error')
assert(await page.locator('.dictate-status').textContent() === '', 'and goes back to idle')
assert(await notes.inputValue() === 'Bom treino.', 'and leaves the note unchanged')
assert(asked === 0, 'a recording too short to hold speech is never transcribed')
assert((await readStored(page)).workoutSessions.sessions[0].note.text === 'Bom treino.', 'and the stored note is unchanged')

noErrors()
await browser.close()
