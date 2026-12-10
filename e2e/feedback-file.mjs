import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { chromium } from 'playwright'
import { START_TIMEOUT_MS, startTestServer } from '../scripts/testServer.mjs'
import { assert, openFresh, openPage, SHOTS } from './_driver.mjs'

const server = await startTestServer({ cwd: process.cwd(), port: null, mode: 'vite', dir: null, detach: false, fakeGh: true, timeoutMs: START_TIMEOUT_MS })
const browser = await chromium.launch()
try {
  const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [], today: null })
  await openFresh(page, server.url + '#treino')
  const button = page.getByRole('button', { name: 'Enviar feedback' })
  await button.waitFor()
  assert(server.env.WORKOUT_TEST === '1', 'a server with a fake gh still runs under WORKOUT_TEST=1 on its own temp database')

  await button.click()
  const dialog = page.getByRole('dialog', { name: 'Nova issue no GitHub' })
  await dialog.getByLabel('Título').fill('Teste do gh falso')
  await dialog.getByLabel('O que aconteceu?').fill('Nada chega ao GitHub.')
  await page.screenshot({ path: `${SHOTS}/feedback-file-panel.png` })
  await dialog.getByRole('button', { name: 'Criar issue' }).click()
  await dialog.waitFor({ state: 'detached' })

  const calls = readFileSync(join(dirname(server.env.WORKOUT_FAKE_GH), 'gh-calls.log'), 'utf8').split('\n')
  assert(calls[0] === 'issue' && calls[1] === 'create', 'Criar issue runs the fake gh issue create')
  assert(calls.includes('Teste do gh falso') && calls.includes('agent:explore'), 'the fake gh gets the title and the agent:explore label')
  await page.screenshot({ path: `${SHOTS}/feedback-file-filed.png` })

  noErrors()
} finally {
  await browser.close()
  server.stop()
}
