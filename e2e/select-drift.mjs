import { chromium } from 'playwright'
import { addGym, appUrl, assert, createWorkoutPlan, openFresh, openPage, openWorkoutTab, readStored, reloadApp, synced, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: REAL_CLOCK })
await openFresh(page, URL + '#treino')

const plant = (select, label, value) => select.evaluate((s, [l, v]) => s.append(new Option(l, v)), [label, value])
const unreadable = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(':unreadable:')))

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Material')
await addGym(page, 'Casa', ['Halteres'])
const exercises = page.getByRole('region', { name: 'Exercícios' })
await exercises.getByLabel('Pesquisar exercício').fill('Standing Barbell Curls')
const needs = () => page.getByRole('list', { name: 'Material de Standing Barbell Curls' }).locator('.need-chip').allTextContents()
const needsBefore = await needs()
const add = page.getByRole('combobox', { name: 'Juntar material a Standing Barbell Curls' })
await plant(add, 'Material apagado', 'mat:apagado')
await add.selectOption('mat:apagado')
await synced(page)
assert((await needs()).join('|') === needsBefore.join('|'), 'a Material option for no known material adds nothing')
assert(!JSON.stringify((await readStored(page)).equipment).includes('mat:apagado'), 'and is not stored')
await reloadApp(page)
assert((await unreadable()).length === 0, 'the Material reloads readable')

noErrors()
await browser.close()
