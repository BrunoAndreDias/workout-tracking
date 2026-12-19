import { closeSheet, openSheet } from './_lifts.mjs'

export const joinLine = (page) => page.getByRole('button', { name: 'Fazer outro em conjunto', exact: true })

export const supersetHeading = (page) => page.locator('.focus-set-label').textContent()

export const supersetDock = (page) => page.locator('.dock-next')

export async function openJoinSheet(page) {
  await joinLine(page).click()
  const sheet = page.getByRole('dialog', { name: 'Fazer em conjunto', exact: true })
  await sheet.waitFor()
  return sheet
}

export async function joinInTurn(page, shortcut) {
  const sheet = await openJoinSheet(page)
  await sheet.getByRole('button', { name: shortcut, exact: true }).click()
  const go = sheet.getByRole('button', { name: /^Juntar \d+ exercícios?$/ })
  const label = await go.textContent()
  await go.click()
  await sheet.waitFor({ state: 'detached' })
  return label
}

export const joinedNotice = (page) => page.getByRole('status').filter({ hasText: /exercícios? juntos?/ })

export const undoJoin = (page) => joinedNotice(page).getByRole('button', { name: 'Anular', exact: true }).click()

export const blockRows = (page) =>
  page.locator('.block-row').evaluateAll((rows) => rows.map((row) => ({ name: row.querySelector('.block-name').textContent, mark: row.querySelector('.block-mark').textContent.trim() || 'check', figures: row.querySelector('.block-figures').textContent })))

export const blockCurrent = (page) => page.locator('.block-current .focus-card-name').textContent()

export async function leaveSuperset(session, name) {
  const sheet = await openSheet(session, name)
  await sheet.getByRole('button', { name: 'Tirar do superset', exact: true }).click()
  await closeSheet(session, name)
}

export const roundSegments = (page) => page.locator('.focus-segs .seg').evaluateAll((els) => els.map((e) => e.className.replace('seg', '').trim() || 'pending').join(' '))
