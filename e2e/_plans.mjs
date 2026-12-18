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
