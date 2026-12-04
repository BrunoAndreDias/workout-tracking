import { chromium } from 'playwright'
import { appUrl, assert, failWhisperDownload, FAKE_MIC_ARGS, openFresh, openPage, SHOTS } from './_driver.mjs'
const URL = appUrl()

const browser = await chromium.launch({ args: FAKE_MIC_ARGS })
const { page, expected, noErrors } = await openPage(browser, { permissions: ['microphone'], expectErrors: [/Dictation could not load the speech model/] })
await failWhisperDownload(page.context())
await openFresh(page, URL + '#treino')

await page.getByRole('button', { name: 'Treino livre' }).click()
const field = page.getByLabel('Notas do treino', { exact: true }).locator('xpath=..')
await field.getByRole('button', { name: 'Ditar nota' }).click()
await page.waitForTimeout(1000)
await page.getByRole('button', { name: 'Parar ditado' }).click()
const status = page.getByRole('alert').filter({ hasText: 'Não foi possível carregar o modelo de voz. Vê a ligação e tenta outra vez.' })
await status.waitFor()
assert(await status.count() === 1, 'a failed model download says so, not that the transcription failed')
await page.screenshot({ path: `${SHOTS}/dictation-model-failed.png`, fullPage: true })

noErrors()
assert(expected.length === 1, 'the failure is logged once')
await browser.close()
