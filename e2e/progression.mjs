import { chromium } from 'playwright'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { appUrl, assert, confirmNext, createWorkoutPlan, daysAgo, leaveFocus, loadApp, liftTarget, openFresh, openPage, openWorkoutTab, putSessions, readStored, SETTINGS_SCHEMA_VERSION, SHOTS, startDay, synced, toIsoDate } from './_driver.mjs'
import { pressRir } from './_dial.mjs'
import { openSettings } from './_settings.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { today: null, mobile: true, expectErrors: [] })

const BENCH = 'Flat Barbell Bench Press'
const SQUAT = 'Barbell Squats'
const settingsStore = async () => {
  await synced(page)
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORE_ADDRESS.settings)
}

await openFresh(page, URL + '#treino')
await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
const { workoutPlans, exercises } = await readStored(page)
const [upper, lower] = workoutPlans.plans[0].blocks[0].days
const idOf = (name) => exercises.exercises.find((e) => e.name === name).id
const lifted = (id, ago, day, exerciseId, kg) => ({ id, date: toIsoDate(daysAgo(ago)), workoutDayId: day.id, exercises: [{ exerciseId, sets: [8, 8, 8].map((reps) => ({ done: true, kg, reps, rir: 2 })), target: { kg, reps: 8, rir: 2 } }] })
await putSessions(page, URL, [lifted('u', 2, upper, idOf(BENCH), 100), lifted('l', 5, lower, idOf(SQUAT), 150)])
await loadApp(page, `${URL}#treino`)

let panel = await openSettings(page)
const progression = panel.getByRole('region', { name: 'Progressão' })
const examples = () => progression.getByRole('list', { name: 'Exemplos de subida de carga' }).locator('li').allInnerTexts()
const nivel = (name) => progression.getByRole('radio', { name, exact: true })

assert((await progression.getByRole('listitem').filter({ hasText: 'A partir de' }).count()) === 2, 'Progressão starts with the two default bands')
assert((await progression.getByLabel('Passo da primeira faixa em kg').inputValue()) === '1' && (await progression.getByLabel('Passo da faixa 2 em kg').inputValue()) === '2,5', 'at +1 kg and +2,5 kg')
assert((await progression.getByLabel('Início da faixa 2 em kg').inputValue()) === '25', 'the second band starts at 25 kg')
assert(await nivel('Intermédio').isChecked(), 'Intermédio is the default Nível')
assert((await progression.getByRole('button', { name: 'Repor a progressão' }).count()) === 0, 'the section has no Repor while it holds the defaults')
let rows = await examples()
assert(rows.length === 2 && rows[0].startsWith('100 kg → 102,5 kg (+2,5%)') && !rows[0].includes('⚠'), `the examples take the plan’s loads: 100 kg is a +2,5% step (got ${JSON.stringify(rows)})`)
assert(rows[1].startsWith('150 kg → 152,5 kg (+1,7%)') && rows[1].includes('⚠'), `and 150 kg on +2,5 kg is +1,7% and shows the warning (got ${JSON.stringify(rows)})`)
await page.screenshot({ path: `${SHOTS}/progression-defaults.png` })

await progression.getByRole('button', { name: 'Adicionar faixa' }).click()
await progression.getByLabel('Início da faixa 3 em kg').fill('100')
await progression.getByLabel('Passo da faixa 3 em kg').fill('5')
rows = await examples()
assert(rows[0].startsWith('100 kg → 105 kg (+5,0%)') && rows[1].startsWith('150 kg → 155 kg (+3,3%)') && !rows.some((r) => r.includes('⚠')), `adding "100 kg → +5 kg" updates the examples and clears the warning (got ${JSON.stringify(rows)})`)
await progression.getByLabel('Início da faixa 3 em kg').fill('20')
assert((await progression.getByLabel('Início da faixa 3 em kg').inputValue()) === '20' && (await examples())[0].startsWith('100 kg → 105 kg'), 'a start that would not rise past the band before it is not saved')
await progression.getByLabel('Início da faixa 3 em kg').fill('100')
assert((await progression.getByRole('button', { name: 'Repor a progressão' }).count()) === 1, 'Repor shows once the section differs')
await page.screenshot({ path: `${SHOTS}/progression-bands.png` })
const stored = await settingsStore()
assert(stored?.version === SETTINGS_SCHEMA_VERSION && JSON.stringify(stored.progression.bands) === '[{"from":0,"step":1},{"from":25,"step":2.5},{"from":100,"step":5}]', 'the bands are written to the settings Store at the current version')
await panel.getByRole('button', { name: 'Fechar' }).click()

const start = page.getByRole('button', { name: 'Começar Upper', exact: true })
await page.getByRole('group', { name: 'Dia de treino' }).getByRole('button', { name: /^Upper / }).click()
assert((await page.locator('.start-row', { hasText: BENCH }).innerText()).includes('105 kg'), 'the start picker previews 105 kg for the bench last done at 100 kg above its range')
await start.click()
const upperCard = page.getByRole('region', { name: 'Upper', exact: true })
assert((await upperCard.getByLabel(`Kg da série 1 de ${BENCH}`).inputValue()) === '105', 'and the started session reads 105 kg')

panel = await openSettings(page)
await nivel('Avançado').check()
assert((await settingsStore())?.progression.rir.main.min === 1, 'choosing Avançado stores the numbers, not the name')
assert((await progression.getByText('O novo Nível vale a partir do próximo treino').count()) === 1, 'and the panel says it applies from the next session')
await page.screenshot({ path: `${SHOTS}/progression-nivel.png` })
await panel.getByRole('button', { name: 'Fechar' }).click()
await leaveFocus(page)
await page.getByRole('button', { name: 'Outro treino neste dia' }).click()
await startDay(page, 'Lower')
const lowerCard = page.getByRole('region', { name: 'Lower', exact: true })
const aim = (await liftTarget(lowerCard, SQUAT)).aim
assert(aim.endsWith('RIR 1–2'), `with Avançado the new session’s Principal aims at RIR 1–2 (got ${aim})`)
let green = []
await pressRir(page, lowerCard.getByRole('button', { name: `RIR de ${SQUAT}` }), async () => { green = await page.locator('.dial .dial-target').allTextContents() })
assert(green.join(' ') === '1 2', `and dial cells 1 and 2 are green (got ${green.join(' ')})`)

panel = await openSettings(page)
await nivel('Intermédio').check()
await nivel('Personalizado').check()
assert(await nivel('Personalizado').isChecked(), 'Personalizado shows while it is chosen, with numbers that match Intermédio')
await nivel('Intermédio').check()
assert(await nivel('Intermédio').isChecked() && !(await nivel('Personalizado').isChecked()), 'choosing Intermédio again leaves Personalizado, since its numbers already match')
await nivel('Avançado').check()
await nivel('Personalizado').check()
await nivel('Avançado').check()
assert(await nivel('Avançado').isChecked(), 'Avançado, Personalizado, Avançado ends on Avançado')
await nivel('Personalizado').check()
const more = (kind, role) => progression.getByRole('button', { name: `Mais RIR ${kind} de ${role}` })
const less = (kind, role) => progression.getByRole('button', { name: `Menos RIR ${kind} de ${role}` })
await more('máximo', 'Principal').click()
assert((await more('máximo', 'Principal').isDisabled()), 'Personalizado: a max above 3 is not possible')
await more('mínimo', 'Principal').click()
await more('mínimo', 'Principal').click()
assert((await more('mínimo', 'Principal').isDisabled()) && (await less('máximo', 'Principal').isDisabled()), 'and a min above the max is not possible')
assert((await settingsStore())?.progression.rir.main.min === 3 && (await settingsStore()).progression.rir.main.max === 3, 'Principal is 3–3 in the Store')
await less('mínimo', 'Principal').click()
await less('mínimo', 'Principal').click()
await less('mínimo', 'Principal').click()
assert(await less('mínimo', 'Principal').isDisabled(), 'a min under 0 is not possible either')
await page.screenshot({ path: `${SHOTS}/progression-custom.png` })

assert((await panel.getByRole('button', { name: 'Repor tudo' }).count()) === 0, 'Repor tudo is not offered while only Progressão differs')
await panel.getByRole('button', { name: 'Mais 15 segundos de Principal' }).click()
assert((await panel.getByRole('button', { name: 'Repor tudo' }).count()) === 1, 'it shows once both sections differ')
confirmNext(page, /Repor "Progressão"/, { accept: false })
await progression.getByRole('button', { name: 'Repor a progressão' }).click()
assert((await progression.getByRole('listitem').filter({ hasText: 'A partir de' }).count()) === 3, 'cancelling the confirm changes nothing')
confirmNext(page, /Repor todas as definições/, { accept: true })
await panel.getByRole('button', { name: 'Repor tudo' }).click()
const reset = await settingsStore()
assert(reset.rest.main === 180 && JSON.stringify(reset.progression.bands) === '[{"from":0,"step":1},{"from":25,"step":2.5}]' && reset.progression.rir.main.min === 2 && reset.progression.rir.main.max === 2, 'Repor tudo resets both sections')
assert(await nivel('Intermédio').isChecked(), 'and the panel reads Intermédio again')
await panel.getByRole('button', { name: 'Fechar' }).click()

noErrors()
await browser.close()
