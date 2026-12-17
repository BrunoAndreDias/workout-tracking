import { dialAngle } from '../src/ui/dial.ts'

const RIR_PLACES = 6
const PAIN_PLACES = 11
const ROLL_STEP_MS = 60
const ROLL_REST_MS = 100

async function touchPath(page, points, stepMs, whileHeld) {
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] })
  const [first, ...rest] = points
  await touch('touchStart', first)
  for (const point of rest) {
    if (stepMs > 0) await page.waitForTimeout(stepMs)
    await touch('touchMove', point)
  }
  if (stepMs > 0) await page.waitForTimeout(ROLL_REST_MS)
  if (whileHeld) await whileHeld()
  await touch('touchEnd', null)
  await cdp.detach()
}

const centreOf = async (button) => {
  await button.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const box = await button.boundingBox()
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function towards(button, choice, places) {
  const from = await centreOf(button)
  const rad = (dialAngle(choice, places) * Math.PI) / 180
  const to = { x: from.x + Math.sin(rad) * 60, y: from.y - Math.cos(rad) * 60 }
  return [0, 0.25, 0.5, 0.75, 1].map((f) => ({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f }))
}

export const rollRir = async (page, button, choice, whileHeld) => touchPath(page, await towards(button, choice, RIR_PLACES), ROLL_STEP_MS, whileHeld)

export const rollPain = async (page, button, choice) => touchPath(page, await towards(button, choice, PAIN_PLACES), ROLL_STEP_MS, null)

export const flickRir = async (page, button, choice) => touchPath(page, await towards(button, choice, RIR_PLACES), 0, null)

export const pressRir = async (page, button, whileHeld) => touchPath(page, [await centreOf(button)], ROLL_STEP_MS, whileHeld)
