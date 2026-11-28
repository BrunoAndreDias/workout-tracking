import { chromium } from 'playwright'
import { appUrl, assert, openFresh, openPage, SHOTS } from './_driver.mjs'
const URL = appUrl()

const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true })
await openFresh(page, URL)
await page.getByRole('region', { name: 'Dados' }).waitFor()

const status = await page.request.get(new globalThis.URL('api/feedback', URL).href)
assert(JSON.stringify(await status.json()) === '{"enabled":false}', 'under WORKOUT_TEST=1 the feedback endpoint says it is off')
await page.waitForLoadState('networkidle')
assert(await page.getByRole('region', { name: 'Feedback' }).count() === 0, 'under WORKOUT_TEST=1 there is no feedback section')
assert(await page.getByRole('button', { name: 'Enviar feedback' }).count() === 0, 'under WORKOUT_TEST=1 there is no Enviar feedback button')

const filed = await page.request.post(new globalThis.URL('api/feedback', URL).href, { data: { title: 'Teste', description: 'Não deve criar nada.' } })
assert(filed.status() === 404, `under WORKOUT_TEST=1 a POST to /api/feedback answers 404 (got ${filed.status()})`)
await page.screenshot({ path: `${SHOTS}/feedback-hidden.png`, fullPage: true })

noErrors()
await browser.close()
