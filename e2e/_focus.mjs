const onPhone = (page) => page.viewportSize().width < 900

export const inFocusView = async (page) => (await page.locator('.focus-bar').count()) > 0

export async function leaveFocus(page) {
  const stepper = page.getByRole('region', { name: 'Data do treino' })
  const back = page.getByRole('button', { name: 'Voltar', exact: true })
  while ((await back.count()) > 0) {
    await back.click()
    await back.or(stepper).first().waitFor()
  }
}

export async function openSessionCard(page, title) {
  const more = page.getByRole('button', { name: 'Mais', exact: true })
  if (!onPhone(page) || (await more.count()) > 0) return
  await page.getByRole('region', { name: title, exact: true }).getByRole('button', { name: /^(Continuar o treino|Abrir)$/ }).click()
  await more.waitFor()
}

export async function openMenuItem(page, name) {
  await page.getByRole('button', { name: 'Mais', exact: true }).click()
  await page.getByRole('menuitem', { name, exact: true }).click()
}

export async function openFinish(page) {
  await openMenuItem(page, 'Terminar treino')
  await page.getByRole('button', { name: 'Concluir', exact: true }).waitFor()
  return page.getByRole('group', { name: 'Como correu?' })
}

export async function rateSession(page, word) {
  if (onPhone(page)) {
    await openFinish(page)
    await page.getByRole('button', { name: `Como correu?: ${word}`, exact: true }).click()
  } else await page.getByRole('button', { name: `No fim do treino: ${word}`, exact: true }).click()
}

export async function skipRest(page) {
  const rest = page.getByRole('region', { name: 'Descanso', exact: true })
  if ((await rest.count()) === 0) return
  await rest.getByRole('button', { name: 'Saltar' }).click()
  await rest.waitFor({ state: 'detached' })
}
