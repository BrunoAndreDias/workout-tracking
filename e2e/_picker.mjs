import { exactly, FlowError } from './_errors.mjs'
import { inFocusView, openMenuItem } from './_focus.mjs'
import { closePlanned, openPlanned, setPlannedCardioMinutes } from './_plans.mjs'

const PICKER_TITLE = /^(Adicionar|Trocar) exercício$/

export async function pickExercise(page, name) {
  const dialog = page.getByRole('dialog', { name: PICKER_TITLE })
  await dialog.getByLabel('Pesquisar exercício').fill(name)
  const found = dialog.locator('.result:not([disabled])').filter({ has: page.locator('.result-name', { hasText: exactly(name) }) })
  if ((await found.count()) > 0) await found.first().click()
  else {
    const create = dialog.getByRole('button', { name: `Criar “${name}”`, exact: true })
    if ((await create.count()) === 0) {
      const names = await dialog.locator('.result:not([disabled]) .result-name').allTextContents()
      throw new FlowError(`cannot pick "${name}": it is already in the day or session`, `pickable: ${names.slice(0, 10).join(', ')}`)
    }
    await create.click()
  }
  await dialog.waitFor({ state: 'detached' })
}

export async function openAddChoice(scope) {
  const add = scope.getByRole('button', { name: 'Adicionar', exact: true })
  if ((await add.count()) > 0 && (await add.getAttribute('aria-expanded')) !== 'true') await add.click()
}

export async function addSessionCardio(scope) {
  if (await inFocusView(scope.page())) return openMenuItem(scope.page(), 'Adicionar cardio')
  await openAddChoice(scope)
  await scope.getByRole('button', { name: 'Cardio', exact: true }).click()
}

export async function addPlannedCardio(day, minutes) {
  await openAddChoice(day)
  await day.getByRole('button', { name: 'Cardio', exact: true }).click()
  await setPlannedCardioMinutes(day, minutes)
}

export async function openPicker(scope, query) {
  const dialog = scope.page().getByRole('dialog')
  if (await inFocusView(scope.page())) await openMenuItem(scope.page(), 'Adicionar exercício')
  else {
    await openAddChoice(scope)
    await scope.getByRole('button', { name: 'Exercício', exact: true }).click()
  }
  await dialog.waitFor()
  if (query !== undefined) await dialog.getByLabel('Pesquisar exercício').fill(query)
}

export async function closePicker(page) {
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Fechar', exact: true }).click()
  await dialog.waitFor({ state: 'detached' })
}

export async function addExercise(scope, name) {
  await openPicker(scope)
  await pickExercise(scope.page(), name)
}

export async function swapExercise(scope, from, to) {
  const panel = await openPlanned(scope, from)
  await panel.getByRole('button', { name: 'Trocar exercício', exact: true }).click()
  await pickExercise(scope.page(), to)
  await closePlanned(scope.page().getByRole('dialog', { name: to, exact: true }))
}
