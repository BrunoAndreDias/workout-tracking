import { chromium } from 'playwright'
import { appUrl, assert, closePlanned, createWorkoutPlan, FIXED_TODAY, leaveFocus, leaveSuperset, noHorizontalScroll, openFresh, openPage, openPlanned, openWorkoutTab, readStored, reloadApp, removePlanned, SHOTS, startDay, WORKOUT_PLANS_SCHEMA_VERSION } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()

const BENCH = 'Flat Barbell Bench Press'
const CRUNCHES = 'Cable Crunches'
const RAISES = 'Dumbbell Lateral Raises'
const CURLS = 'Standing Barbell Curls'
const PRESS_DOWNS = 'Cable Press-Downs'
const JOIN = 'Juntar com o seguinte'
const LEAVE = 'Tirar do superset'

for (const mobile of [true, false]) {
  const where = mobile ? 'phone' : 'desktop'
  const { page, noErrors } = await openPage(browser, { today: FIXED_TODAY, mobile, expectErrors: [] })
  await openFresh(page, URL + '#treino')
  await openWorkoutTab(page, 'Plano de treino')
  await createWorkoutPlan(page, { name: 'Força', days: 3 })

  const day = page.getByRole('region', { name: 'Upper', exact: true })
  const group = () => day.getByRole('list', { name: 'Superset', exact: true })
  const groupNames = () => group().getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  const muscles = () => day.getByRole('complementary', { name: 'Músculos de Upper' }).evaluate((el) => el.textContent)
  let blockIx = 0
  const storedDay = async () => (await readStored(page)).workoutPlans.plans[0].blocks[blockIx].days[0]
  const idOf = async (name) => (await readStored(page)).exercises.exercises.find((e) => e.name === name).id
  const small = (scope) =>
    scope.locator('button').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })).filter((s) => s.w < 44 || s.h < 44).map((s) => `${s.name} ${Math.round(s.w)}x${Math.round(s.h)}`))
  const musclesBefore = await muscles()
  const weeklyBefore = mobile ? null : await page.getByRole('region', { name: 'Músculos por semana' }).textContent()

  assert((await group().count()) === 0 && (await storedDay()).supersets === undefined, `${where}: a new plan’s days have no superset`)

  const curls = await openPlanned(day, CURLS)
  assert((await curls.getByRole('button', { name: LEAVE, exact: true }).count()) === 0 && (await curls.getByRole('button', { name: JOIN, exact: true }).count()) === 1, `${where}: Curls, followed by Press-Downs, offers ${JOIN} and not ${LEAVE}`)
  assert((await small(curls)).length === 0, `${where}: every control of the panel is 44 px or more (${await small(curls)})`)
  await curls.getByRole('button', { name: JOIN, exact: true }).click()
  assert((await curls.getByRole('button', { name: JOIN, exact: true }).count()) === 0 && (await curls.getByRole('button', { name: LEAVE, exact: true }).count()) === 1, `${where}: once joined, Curls offers ${LEAVE} and no ${JOIN}`)
  await closePlanned(curls)

  assert((await groupNames()).join('|') === `Editar ${CURLS}|Editar ${PRESS_DOWNS}`, `${where}: Curls and Press-Downs sit together under Superset, in order`)
  assert((await day.locator('.planned-superset-label').textContent()) === 'Superset', `${where}: the group is headed Superset`)
  assert((await muscles()) === musclesBefore, `${where}: the day’s muscle counts are the same after joining`)
  if (!mobile) assert((await page.getByRole('region', { name: 'Músculos por semana' }).textContent()) === weeklyBefore, 'Músculos por semana shows the same numbers')
  const stored = await storedDay()
  assert(JSON.stringify(stored.supersets) === JSON.stringify([[await idOf(CURLS), await idOf(PRESS_DOWNS)]]) && (await readStored(page)).workoutPlans.version === WORKOUT_PLANS_SCHEMA_VERSION, `${where}: the day stores supersets [[Curls, Press-Downs]] at the current version`)
  assert(await noHorizontalScroll(page, []), `${where}: no horizontal scroll`)
  await page.screenshot({ path: `${SHOTS}/plan-superset-${where}.png` })

  const crunches = await openPlanned(day, CRUNCHES)
  assert((await crunches.getByRole('button', { name: JOIN, exact: true }).count()) === 0, `${where}: the last Planned Exercise offers no ${JOIN}`)
  await closePlanned(crunches)
  const bench = await openPlanned(day, BENCH)
  assert((await bench.getByRole('button', { name: JOIN, exact: true }).count()) === 1, `${where}: the first one offers ${JOIN}`)
  await closePlanned(bench)

  await reloadApp(page)
  await openWorkoutTab(page, 'Plano de treino')
  assert((await groupNames()).join('|') === `Editar ${CURLS}|Editar ${PRESS_DOWNS}`, `${where}: the superset is still there after a reload`)

  const pressDowns = await openPlanned(day, PRESS_DOWNS)
  assert((await pressDowns.getByRole('button', { name: LEAVE, exact: true }).count()) === 1 && (await pressDowns.getByRole('button', { name: JOIN, exact: true }).count()) === 1, `${where}: Press-Downs, last of its superset, offers ${LEAVE} and ${JOIN} (to extend it)`)
  await closePlanned(pressDowns)

  await openWorkoutTab(page, 'Registo')
  await startDay(page, 'Upper')
  const session = page.locator('body')
  const [started] = (await readStored(page)).workoutSessions.sessions
  assert(JSON.stringify(started.supersets) === JSON.stringify([[{ exerciseId: await idOf(CURLS), offset: 0 }, { exerciseId: await idOf(PRESS_DOWNS), offset: 0 }]]), `${where}: the session starts with Curls and Press-Downs as one superset`)
  if (mobile) {
    await page.locator('.queue-group').click()
    await leaveSuperset(session, CURLS)
    assert((await readStored(page)).workoutSessions.sessions[0].supersets === undefined, 'Tirar do superset in the session leaves the session with none')
  } else {
    const card = page.getByRole('region', { name: 'Upper', exact: true })
    const together = card.getByRole('group', { name: 'Superset', exact: true })
    assert((await together.locator('.lift-name').allTextContents()).join('|') === `${CURLS}|${PRESS_DOWNS}`, 'at 1280 px the session card shows them together under Superset')
  }
  assert(JSON.stringify((await storedDay()).supersets) === JSON.stringify(stored.supersets), `${where}: the plan still holds the superset after the session changed its own`)

  if (mobile) await leaveFocus(page)
  await openWorkoutTab(page, 'Plano de treino')
  if (mobile) await page.locator('.plan-row').first().click()
  const blocksCard = mobile ? page.getByRole('dialog', { name: 'Blocos' }) : page.getByRole('region', { name: 'Blocos' })
  await blocksCard.getByRole('button', { name: 'Novo bloco', exact: true }).click()
  if (mobile) await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  blockIx = 1
  const planBlocks = async () => (await readStored(page)).workoutPlans.plans[0].blocks
  assert((await planBlocks()).length === 2 && JSON.stringify((await storedDay()).supersets) === JSON.stringify(stored.supersets), `${where}: Novo bloco copies the superset`)

  const blockA = page.getByRole('region', { name: 'Upper', exact: true })
  {
    const swapPanel = await openPlanned(blockA, CURLS)
    await swapPanel.getByRole('button', { name: 'Trocar exercício', exact: true }).click()
    const where2 = swapPanel.getByRole('group', { name: 'Trocar em' })
    if ((await where2.count()) > 0) await where2.getByRole('button', { name: /^Só em / }).click()
    await page.getByRole('searchbox', { name: 'Pesquisar exercício' }).or(page.getByLabel('Pesquisar exercício')).first().fill('Hammer Curls')
    await page.locator('.result').filter({ hasText: 'Hammer Curls' }).first().click()
    const hammer = (await readStored(page)).exercises.exercises.find((e) => e.name === 'Hammer Curls').id
    assert(JSON.stringify((await storedDay()).supersets) === JSON.stringify([[hammer, await idOf(PRESS_DOWNS)]]), `${where}: swapping Curls for Hammer Curls keeps the superset with the new Exercise`)
    await closePlanned(page.getByRole('dialog', { name: 'Hammer Curls', exact: true }))
    assert(JSON.stringify((await planBlocks())[0].days[0].supersets) === JSON.stringify(stored.supersets), `${where}: and Bloco A keeps its own`)
  }

  const dayAgain = page.getByRole('region', { name: 'Upper', exact: true })
  await removePlanned(dayAgain, PRESS_DOWNS)
  assert((await storedDay()).supersets === undefined && (await dayAgain.getByRole('list', { name: 'Superset', exact: true }).count()) === 0, `${where}: removing Press-Downs leaves one row and no superset`)
  assert((await dayAgain.getByRole('button', { name: /^Editar / }).count()) === 7, `${where}: and seven Planned Exercises`)
  await page.screenshot({ path: `${SHOTS}/plan-superset-${where}-after.png` })
  noErrors()
  await page.close()
}

await browser.close()
