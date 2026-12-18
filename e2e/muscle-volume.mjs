import { chromium } from 'playwright'
import { appUrl, assert, createWorkoutPlan, exactly, noHorizontalScroll, openFresh, openPage, editPlanned, openWorkoutTab, removePlanned, SHOTS, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: null })
await openFresh(page, URL + '#treino')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
const weekly = page.getByRole('region', { name: 'Músculos por semana', exact: true })
const ranked = weekly.getByRole('list', { name: /do que tem mais séries/ })
const gaps = weekly.getByRole('list', { name: 'Grupos sem séries' })
const rowOf = (name) => weekly.locator('.volume-row', { has: page.locator('.muscle-name', { hasText: exactly(name) }) })
const text = (loc, sel) => loc.locator(sel).allTextContents().then((t) => t.join('|'))
const pressed = () => text(weekly.locator('.volume-row[aria-pressed="true"]'), '.muscle-name')
const front = weekly.locator('.volume-figure').first()
const back = weekly.locator('.volume-figure').nth(1)

const upper = await workoutDay(page, 'Upper')
const upperMuscles = upper.getByRole('complementary', { name: 'Músculos de Upper' })
const daySets = () => upperMuscles.locator('.day-muscle').evaluateAll((els) => els.map((e) => [...e.querySelectorAll('.muscle-name, .muscle-sets')].map((s) => s.textContent).join(' ')).join(' | '))
assert(await daySets() === 'Peito 4,5 séries | Costas 7,5 séries | Ombro (frente) 4,5 séries | Ombro (lado) 4,5 séries | Ombro (trás) 3 séries | Bíceps 6 séries | Tríceps 6 séries | Antebraços 4,5 séries | Abdominais 4,5 séries', 'beside its list, Upper shows the sets of each muscle group it trains, half a set for each group an Exercise only helps')
await upper.screenshot({ path: `${SHOTS}/workout-day-muscles.png` })
await page.setViewportSize({ width: 375, height: 812 })
assert(await noHorizontalScroll(page, []), 'Upper with its muscle sets has no horizontal scroll at 375 px')
await upper.screenshot({ path: `${SHOTS}/workout-day-muscles-mobile.png` })
await page.setViewportSize({ width: 1280, height: 900 })
const weekSets = (name) => rowOf(name).locator('.volume-sets').textContent()
assert(await weekSets('Peito') === '9 séries', 'Músculos por semana gives Peito 9 sets a week')
await editPlanned(upper, 'Flat Barbell Bench Press', (panel) => panel.getByLabel('Séries de Flat Barbell Bench Press').fill('5'))
assert(await weekSets('Peito') === '11 séries', 'raising the bench press to 5 sets makes Peito 11 sets a week')
assert(await daySets() === 'Peito 6,5 séries | Costas 7,5 séries | Ombro (frente) 5,5 séries | Ombro (lado) 4,5 séries | Ombro (trás) 3 séries | Bíceps 6 séries | Tríceps 7 séries | Antebraços 4,5 séries | Abdominais 4,5 séries', 'and Peito 6,5 sets on Upper, with half a set more for the front delt and triceps per bench set')
await editPlanned(upper, 'Flat Barbell Bench Press', (panel) => panel.getByLabel('Séries de Flat Barbell Bench Press').fill('3'))
assert(await weekSets('Peito') === '9 séries', 'and back to 3 sets, 9')

assert(await text(ranked, '.muscle-name') === 'Costas|Antebraços|Quadríceps|Bíceps|Tríceps|Glúteos|Peito|Ombro (frente)|Posteriores|Abdominais|Gémeos|Ombro (lado)|Ombro (trás)', 'the trained groups rank by weekly sets, equal ones in the picker’s order, each delt head on its own')
assert(await text(ranked, '.volume-sets') === '13,5 séries|13,5 séries|12 séries|12 séries|12 séries|10,5 séries|9 séries|9 séries|9 séries|9 séries|7,5 séries|6 séries|6 séries', 'each with its weekly sets, halves with a decimal comma')
assert(await text(weekly.locator('.volume-row[data-top]'), '.muscle-name') === 'Costas|Antebraços', 'every group tied for the most sets stands out')
assert(await text(rowOf('Costas'), '.volume-zone') === 'na zona' && await text(rowOf('Peito'), '.volume-zone') === 'abaixo', 'a tag says where the sets fall against 10–20')
assert(await gaps.count() === 0, 'the template trains every group, at least through half sets')
assert((await back.locator('[data-group="back"]').first().getAttribute('style')).includes('--volume: 100%') && (await front.locator('[data-group="chest"]').first().getAttribute('style')).includes('--volume: 74%'), 'the body shades each group by its sets over the most')
assert((await front.locator('[data-group="delt-side"]').first().getAttribute('style')).includes('--volume: 57%') && (await back.locator('[data-group="delt-rear"]').first().getAttribute('style')).includes('--volume: 57%'), 'and each delt head by its own sets')
const fills = (loc) => loc.evaluateAll((els) => els.map((el) => getComputedStyle(el).fill))
const uncounted = [...(await fills(front.locator('path.bm-region:not([data-group])'))), ...(await fills(back.locator('path.bm-region:not([data-group])')))]
assert(uncounted.length >= 2 && uncounted.every((f) => f !== 'rgb(0, 0, 0)'), `the adductors and lower back, which count for no group, are painted plain, not black (got ${uncounted.join(', ')})`)

await rowOf('Costas').click()
assert(await pressed() === 'Costas' && await text(rowOf('Costas'), '.volume-detail') === '10% das séries da semana · Upper · Full body', 'a row picks its group and says its share and days')
assert(await weekly.locator('.volume-row[data-dim]').count() === 12 && await back.locator('[data-group="back"][data-selected]').count() > 0, 'the other rows dim, and the body picks the group too')
await rowOf('Costas').click()
assert(await pressed() === '' && await weekly.locator('svg[data-picked]').count() === 0, 'the same row again clears it')

await front.locator('[data-group="chest"]').first().click()
assert(await pressed() === 'Peito', 'a tap on the body picks its group in the list')
await front.locator('[data-group="chest"]').nth(2).click()
assert(await pressed() === '', 'the mirrored half takes the tap too, and clears it')
await front.locator('[data-group="delt-side"]').first().click()
assert(await pressed() === 'Ombro (lado)', 'a tap on a delt head picks that head')
await front.locator('[data-group="delt-side"]').first().click()
await weekly.screenshot({ path: `${SHOTS}/muscle-volume.png` })

for (const [name, day] of [['Standing Overhead Barbell Press', 'Upper'], ['Standing Overhead Barbell Press', 'Full body'], ['Dumbbell Lateral Raises', 'Upper']]) {
  await removePlanned(await workoutDay(page, day), name)
}
assert(await text(gaps, '.volume-row') === 'Ombro (lado)sem séries', 'with the overhead press and lateral raises gone, the side delt is listed apart, with no sets')
assert(await front.locator('[data-group="delt-side"][data-untrained]').count() > 0, 'and the body outlines it')
await front.locator('[data-group="delt-side"]').first().click()
assert(await pressed() === 'Ombro (lado)' && await text(rowOf('Ombro (lado)'), '.volume-detail') === 'Nenhum exercício do plano trabalha este grupo.', 'an untrained group says no Exercise trains it')

const notes = await weekly.locator('.volume-notes li').allTextContents()
assert(notes.join(' / ') === 'Sem séries no plano: Ombro (lado). / Abaixo de 10 séries por semana: Peito (6), Ombro (frente) (3), Ombro (trás) (6), Posteriores (9), Tríceps (9), Abdominais (6), Gémeos (7,5). / Costas tem 2,0× as séries de Peito.', `Onde podes olhar notes the gaps, what is under 10 sets and an uneven pair (got ${notes.join(' / ')})`)
assert(await weekly.getByText('Não é uma regra.', { exact: false }).count() === 1, 'and says the range is only a reference')

for (const width of [390, 375]) {
  await page.setViewportSize({ width, height: 844 })
  assert(await noHorizontalScroll(page, []), `Músculos por semana has no horizontal scroll at ${width} px`)
}
await weekly.screenshot({ path: `${SHOTS}/muscle-volume-mobile.png` })

noErrors()
await browser.close()
