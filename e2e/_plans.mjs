export async function openPlanned(day, name) {
  await day.getByRole('button', { name: new RegExp(`^Editar ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }).click()
  const panel = day.page().getByRole('dialog', { name, exact: true })
  await panel.waitFor()
  return panel
}

export async function closePlanned(panel) {
  await panel.getByRole('button', { name: 'Fechar', exact: true }).click()
  await panel.waitFor({ state: 'detached' })
}

export async function openSwapOnThisDay(panel) {
  await panel.getByRole('button', { name: 'Trocar exercício', exact: true }).click()
  const where = panel.getByRole('group', { name: 'Trocar em' })
  if ((await where.count()) > 0) await where.getByRole('button', { name: /^Só em / }).click()
}

export async function editPlanned(day, name, edit) {
  const panel = await openPlanned(day, name)
  await edit(panel)
  await closePlanned(panel)
}

export async function removePlanned(day, name) {
  const panel = await openPlanned(day, name)
  await panel.getByRole('button', { name: /^Remover (cardio )?de /, exact: false }).click()
  await panel.waitFor({ state: 'detached' })
}

export async function setPlannedCardioMinutes(day, minutes) {
  await editPlanned(day, 'Cardio', (panel) => panel.getByRole('textbox', { name: 'Minutos de cardio' }).fill(String(minutes)))
}

export async function logCardio(session, minutes) {
  const cardio = session.getByRole('group', { name: 'Cardio', exact: true })
  const field = cardio.getByRole('textbox', { name: 'Minutos de cardio' })
  await field.fill(String(minutes))
  await field.press('Enter')
  const tick = cardio.getByRole('button', { name: 'Cardio feito' })
  if ((await tick.getAttribute('aria-pressed')) !== 'true') await tick.click()
}
