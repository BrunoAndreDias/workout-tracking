import { chromium } from 'playwright'
import { appUrl, assert, longDate, openFresh, openPage, SHOTS, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()

async function waitForALaterRender(page) {
  await page.evaluate(() => { window.location.hash = 'treino/2026-05-01' })
  await page.locator('.date-title').filter({ hasText: longDate.format(new Date(2026, 4, 1)) }).first().waitFor()
}

const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [], today: REAL_CLOCK })
await page.addInitScript(() => {
  window.e2eFeedbackRead = new Promise((read) => {
    const appFetch = window.fetch
    window.fetch = async (...args) => {
      const res = await appFetch(...args)
      if (new URL(res.url).pathname !== '/api/feedback') return res
      const json = res.json.bind(res)
      res.json = async () => {
        try {
          return await json()
        } finally {
          read()
        }
      }
      return res
    }
  })
})
await openFresh(page, URL + '#treino')
await page.getByRole('navigation', { name: 'Treino' }).waitFor()

const status = await page.request.get(new globalThis.URL('api/feedback', URL).href)
assert(JSON.stringify(await status.json()) === '{"enabled":false}', 'under WORKOUT_TEST=1 the feedback endpoint says it is off')
await page.evaluate(() => window.e2eFeedbackRead)
await waitForALaterRender(page)
assert(await page.getByRole('button', { name: 'Enviar feedback' }).count() === 0, 'under WORKOUT_TEST=1 there is no Enviar feedback button')

const filed = await page.request.post(new globalThis.URL('api/feedback', URL).href, { data: { title: 'Teste', description: 'Não deve criar nada.' } })
assert(filed.status() === 404, `under WORKOUT_TEST=1 a POST to /api/feedback answers 404 (got ${filed.status()})`)
await page.screenshot({ path: `${SHOTS}/feedback-hidden.png`, fullPage: true })

noErrors()
await browser.close()
