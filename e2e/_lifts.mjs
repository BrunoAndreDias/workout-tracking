// An Exercise of a session: only one opens with the session, so these open a folded one first.
export async function openLift(session, name) {
  const lift = session.getByRole('group', { name, exact: true })
  const folded = lift.locator('.lift-summary')
  if ((await folded.count()) > 0) await folded.click()
  await lift.locator('.lift-head-btn').waitFor()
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
