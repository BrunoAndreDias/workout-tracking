import { chromium } from 'playwright'
import { addGymWhileServerUnreachable, appUrl, assert, createWorkoutPlan, FAILED_LOAD, leaveFocus, offlineLine, openFresh, openPage, openWorkoutTab, reloadApp, serverReachableAgain, SHOTS, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()

const browser = await chromium.launch()
const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

for (const mobile of [true, false]) {
  const where = mobile ? 'phone' : 'desktop'
  const { page, noErrors } = await openPage(browser, { mobile, expectErrors: [FAILED_LOAD], today: REAL_CLOCK })
  const posted = []
  let stalls = false
  const feedbackRoute = (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } })
    if (stalls) return
    posted.push(route.request().postDataJSON())
    if (posted.length === 1) return route.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad Gateway</html>' })
    if (posted.length === 2) return route.fulfill({ status: 502, json: { error: 'O gh não criou a issue: offline' } })
    return route.fulfill({ status: 201, json: { issueUrl: 'https://example.test/issues/1' } })
  }
  await page.route('**/api/feedback', feedbackRoute)
  await openFresh(page, URL + '#treino')
  await openWorkoutTab(page, 'Plano de treino')
  await createWorkoutPlan(page, { name: 'Força', days: 3 })
  await reloadApp(page)

  const button = page.getByRole('button', { name: 'Enviar feedback' })
  await button.waitFor()
  const viewport = page.viewportSize()
  const bottomBar = page.getByRole('navigation', { name: 'Secções' })
  const floor = async () => (mobile ? (await bottomBar.boundingBox()).y : viewport.height)
  const below = mobile ? 'the bottom bar' : 'the bottom of the window, as the sidebar replaces the bottom bar'
  const corner = async (tab) => {
    const box = await button.boundingBox()
    assert(box && Math.round(viewport.width - box.x - box.width) === 16 && Math.round((await floor()) - box.y - box.height) === 16, `${where}, ${tab}: Enviar feedback floats 16 px from the right, 16 px above ${below}, without scrolling`)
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
    if (tab === 'Registo') {
      await page.getByRole('button', { name: 'Começar Upper' }).click()
      await leaveFocus(page)
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const fab = await corner(`${tab} scrolled to the end`)
    const last = await page.evaluate(() => {
      const flowing = [...document.querySelectorAll('main:not([hidden]) > *')].filter((el) => getComputedStyle(el).position !== 'fixed')
      const { y, height } = flowing.at(-1).getBoundingClientRect()
      return { y, height }
    })
    assert(last.y + last.height <= fab.y, `${where}, ${tab}: at the end of the page the last content ends above Enviar feedback`)
    await page.screenshot({ path: `${SHOTS}/feedback-button-${where}-${tab === 'Registo' ? 'registo' : 'plano'}-end.png` })
  }

  await openWorkoutTab(page, 'Material')
  await addGymWhileServerUnreachable(page, 'Casa')
  const offline = offlineLine(page)
  const line = await offline.boundingBox()
  const fab = await corner('with a sync line')
  assert(line.y + line.height <= fab.y && !overlaps(line, fab), `${where}: the sync line sits above Enviar feedback`)
  await page.screenshot({ path: `${SHOTS}/feedback-button-${where}-sync.png` })
  await serverReachableAgain(page)
  await offline.waitFor({ state: 'detached' })

  await button.click()
  const dialog = page.getByRole('dialog', { name: 'Nova issue no GitHub' })
  await dialog.getByLabel('Título').fill('Teste')
  await dialog.getByLabel('O que aconteceu?').fill('Só um teste.')
  await dialog.getByRole('button', { name: 'Criar issue' }).click()
  await dialog.getByRole('alert').filter({ hasText: 'Não foi possível criar a issue: O servidor respondeu 502 com uma resposta inválida.' }).waitFor()
  await dialog.getByRole('button', { name: 'Criar issue' }).click()
  await dialog.getByRole('alert').filter({ hasText: 'Não foi possível criar a issue: O gh não criou a issue: offline' }).waitFor()
  assert(await dialog.getByLabel('Título').inputValue() === 'Teste', `${where}: a refused filing keeps the panel open with what was typed`)
  await dialog.getByRole('button', { name: 'Criar issue' }).click()
  await dialog.waitFor({ state: 'detached' })
  assert(posted.length === 3 && posted[2].title === 'Teste', `${where}: Criar issue again posts the feedback once more`)
  await button.click()
  assert(await dialog.getByRole('alert').count() === 0 && await dialog.getByLabel('Título').inputValue() === '', `${where}: after filing, the panel opens empty, without the old error`)
  await dialog.getByRole('button', { name: 'Fechar' }).click()
  await dialog.waitFor({ state: 'detached' })
  assert(await page.getByText('Issue criada').count() === 0, `${where}: filing shows no Issue criada notice`)
  await corner('after filing')

  if (!mobile) {
    stalls = true
    await page.clock.install()
    await button.click()
    await dialog.getByLabel('Título').fill('Parado')
    await dialog.getByLabel('O que aconteceu?').fill('O gh não responde.')
    await dialog.getByRole('button', { name: 'Criar issue' }).click()
    await dialog.getByRole('button', { name: 'A criar a issue…' }).waitFor()
    await page.clock.runFor(19_000)
    assert(await dialog.getByRole('button', { name: 'A criar a issue…' }).isVisible(), `${where}: a filing still waits for the server after 19 s`)
    await page.clock.runFor(2_000)
    await dialog.getByRole('alert').filter({ hasText: 'Não foi possível criar a issue: O servidor não respondeu a tempo. Vê no GitHub se a issue foi criada antes de tentar de novo.' }).waitFor()
    assert(await dialog.getByRole('button', { name: 'Criar issue' }).isEnabled(), `${where}: after a filing that never answers, Criar issue can be pressed again`)
    assert(await dialog.getByLabel('Título').inputValue() === 'Parado', `${where}: a filing that never answers keeps what was typed`)
    await page.unroute('**/api/feedback', feedbackRoute)
  }

  noErrors()
  await page.close()
}

await browser.close()
