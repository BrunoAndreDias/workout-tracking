const onPhone = (session) => session.page().viewportSize().width < 900

/** Below 900 px the sheet an Exercise's three dots open (or a tap on its row under Feitos): its dialog, named by the Exercise. */
export async function openSheet(session, name) {
  const page = session.page()
  const sheet = page.getByRole('dialog', { name, exact: true })
  if ((await sheet.count()) > 0) return sheet
  const done = session.locator('.queue-row-done').filter({ has: page.getByText(name, { exact: true }) })
  if ((await done.count()) > 0) await done.click()
  else {
    const card = await openLift(session, name)
    await card.getByRole('button', { name: `Mais opções de ${name}`, exact: true }).click()
  }
  await sheet.waitFor()
  return sheet
}

export async function closeSheet(session, name) {
  const page = session.page()
  const sheet = page.getByRole('dialog', { name, exact: true })
  if ((await sheet.count()) === 0) return
  await page.keyboard.press('Escape')
  await sheet.waitFor({ state: 'detached' })
}

export async function openLift(session, name) {
  const page = session.page()
  const lift = session.getByRole('group', { name, exact: true })
  const queued = session.locator('.queue-row:not(.queue-row-done)').filter({ has: page.getByText(name, { exact: true }) })
  const folded = lift.locator('.lift-summary')
  if (onPhone(session) && (await lift.count()) === 0 && (await queued.count()) === 0) return openSheet(session, name)
  if ((await lift.count()) === 0 && (await queued.count()) > 0) await queued.click()
  else if ((await folded.count()) > 0) await folded.click()
  await lift.locator('.lift-head-btn, .focus-card-name').first().waitFor()
  return lift
}

async function liftMenuItem(session, name, item) {
  if (onPhone(session)) {
    const sheet = await openSheet(session, name)
    await sheet.getByRole('button', { name: item, exact: true }).click()
    await closeSheet(session, name)
    return
  }
  const lift = await openLift(session, name)
  await lift.getByRole('button', { name: `Mais opções de ${name}`, exact: true }).click()
  await lift.getByRole('menuitem', { name: item, exact: true }).click()
}

export async function liftTarget(session, name) {
  const lift = await openLift(session, name)
  const line = lift.locator('button.lift-target')
  if ((await line.count()) > 0 && (await line.getAttribute('aria-expanded')) === 'false') await line.click()
  const text = async (selector) => {
    const at = lift.locator(selector)
    return (await at.count()) > 0 ? at.first().textContent() : null
  }
  return { today: await text('.lift-today'), badge: await text('.lift-badge'), last: await text('.lift-last'), change: await text('.lift-change'), aim: await text('.lift-aim') }
}

export const removeLastSet = (session, name) => liftMenuItem(session, name, 'Remover última série')

export const removeSessionExercise = (session, name) => liftMenuItem(session, name, `Remover ${name}`)

export const exerciseNames = (session) => session.locator('.lift-name, .focus-card-name, .queue-name').allTextContents()
