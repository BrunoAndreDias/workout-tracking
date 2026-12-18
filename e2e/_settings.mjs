import { leaveFocus } from './_focus.mjs'

export async function openSettings(page) {
  await leaveFocus(page)
  await page.getByRole('button', { name: 'Definições' }).click()
  const panel = page.getByRole('dialog', { name: 'Definições' })
  await panel.waitFor()
  return panel
}

export async function closeSettings(page) {
  const panel = page.getByRole('dialog', { name: 'Definições' })
  await panel.getByRole('button', { name: 'Fechar' }).click()
  await panel.waitFor({ state: 'detached' })
}

export async function setTheme(page, name) {
  const panel = await openSettings(page)
  await panel.getByRole('radio', { name, exact: true }).check()
  await closeSettings(page)
}
