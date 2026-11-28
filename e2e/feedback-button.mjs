import { chromium } from 'playwright'
import { addGym, appUrl, assert, createWorkoutPlan, openFresh, openPage, openWorkoutTab, reloadApp, SHOTS } from './_driver.mjs'
const URL = appUrl()
const OFFLINE = 'Sem ligação ao servidor. As alterações ficam neste navegador até voltar.'

const browser = await chromium.launch()
const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

for (const mobile of [true, false]) {
  const where = mobile ? 'phone' : 'desktop'
  const { page, noErrors } = await openPage(browser, { mobile, allowFailedLoads: true })
  const posted = []
  await page.route('**/api/feedback', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } })
    posted.push(route.request().postDataJSON())
    return route.fulfill({ status: 201, json: { issueUrl: 'https://example.test/issues/1' } })
  })
  await openFresh(page, URL + '#treino')
  await openWorkoutTab(page, 'Plano de treino')
  await createWorkoutPlan(page, { name: 'Força', days: 3 })
  await reloadApp(page)
  await page.waitForLoadState('networkidle')

  const button = page.getByRole('button', { name: 'Enviar feedback' })
  const viewport = page.viewportSize()
  const corner = async (tab) => {
    const box = await button.boundingBox()
    assert(box && Math.round(viewport.width - box.x - box.width) === 16 && Math.round(viewport.height - box.y - box.height) === 16, `${where}, ${tab}: Enviar feedback floats 16 px from the bottom-right corner without scrolling`)
    return box
  }
  for (const tab of ['Registo', 'Plano de treino', 'Material']) {
    await openWorkoutTab(page, tab)
    await corner(tab)
  }
  assert((await button.innerText()).trim() === '', `${where}: Enviar feedback is an icon with no text`)
  assert(await page.getByRole('region', { name: 'Feedback' }).count() === 0, `${where}: there is no Feedback section on the page`)

  for (const tab of ['Plano de treino', 'Registo']) {
    await openWorkoutTab(page, tab)
    if (tab === 'Registo') await page.getByRole('button', { name: 'Começar Push' }).click()
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const fab = await corner(`${tab} scrolled to the end`)
    const last = await page.getByRole('region', { name: 'Dados' }).boundingBox()
    assert(last.y + last.height <= fab.y, `${where}, ${tab}: at the end of the page Dados ends above Enviar feedback`)
    await page.screenshot({ path: `${SHOTS}/feedback-button-${where}-${tab === 'Registo' ? 'registo' : 'plano'}-end.png` })
  }

  await openWorkoutTab(page, 'Material')
  await page.route('**/api/stores**', (route) => route.abort())
  await addGym(page, 'Casa')
  const offline = page.getByRole('status').filter({ hasText: OFFLINE })
  await offline.waitFor()
  const line = await offline.boundingBox()
  const fab = await corner('with a sync line')
  assert(line.y + line.height <= fab.y && !overlaps(line, fab), `${where}: the sync line sits above Enviar feedback`)
  await page.screenshot({ path: `${SHOTS}/feedback-button-${where}-sync.png` })
  await page.unroute('**/api/stores**')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await offline.waitFor({ state: 'detached' })

  await button.click()
  const dialog = page.getByRole('dialog', { name: 'Nova issue no GitHub' })
  await dialog.getByLabel('Título').fill('Teste')
  await dialog.getByLabel('O que aconteceu?').fill('Só um teste.')
  await dialog.getByRole('button', { name: 'Criar issue' }).click()
  await dialog.waitFor({ state: 'detached' })
  assert(posted.length === 1 && posted[0].title === 'Teste', `${where}: Criar issue posts the feedback once`)
  assert(await page.getByText('Issue criada').count() === 0, `${where}: filing shows no Issue criada notice`)
  await corner('after filing')

  noErrors()
  await page.close()
}

await browser.close()
