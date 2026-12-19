export async function openLift(session, name) {
  const lift = session.getByRole('group', { name, exact: true })
  const queued = session.locator('.queue-row').filter({ has: session.page().getByText(name, { exact: true }) })
  const folded = lift.locator('.lift-summary')
  if ((await lift.count()) === 0 && (await queued.count()) > 0) await queued.click()
  else if ((await folded.count()) > 0) await folded.click()
  await lift.locator('.lift-head-btn, .focus-card-name').first().waitFor()
  return lift
}

async function liftMenuItem(session, name, item) {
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
