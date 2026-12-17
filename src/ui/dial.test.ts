import { describe, expect, it } from 'vitest'
import { dialAngle, dialCentre, dialChoice, dialRadius, dialReach, isFast, isFlick } from './dial.ts'

const RIRS = [0, 1, 2, 3, 4, 5]
const towards = (degrees: number, distance = 60) => {
  const rad = (degrees * Math.PI) / 180
  return dialChoice(Math.sin(rad) * distance, -Math.cos(rad) * distance, RIRS)
}

describe('the RIR dial', () => {
  it('picks nothing while the thumb stays where it pressed', () => {
    expect(dialChoice(0, 0, RIRS)).toBeNull()
    expect(dialChoice(5, -6, RIRS)).toBeNull()
  })

  it('runs 0 to 5 clockwise like a volume knob, from bottom-left over the top to bottom-right', () => {
    expect([225, 279, 333, 27, 81, 135].map((d) => towards(d))).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('picks the nearest value to the thumb’s direction', () => {
    expect(towards(350)).toBe(2)
    expect(towards(90)).toBe(4)
    expect(towards(270)).toBe(1)
  })

  it('takes the bottom centre as the choice that clears', () => {
    expect(towards(180)).toBe('clear')
    expect(towards(200)).toBe('clear')
  })

  it('keeps the whole dial on screen near an edge', () => {
    expect(dialCentre(380, 20, 390, 844, dialRadius(RIRS.length))).toEqual({ x: 390 - 114, y: 114 })
    expect(dialCentre(200, 400, 390, 844, dialRadius(RIRS.length))).toEqual({ x: 200, y: 400 })
  })
})

describe('the pain dial', () => {
  const PAINS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  const placeOf = (place: number | 'clear', radius: number) => {
    const rad = (dialAngle(place, PAINS.length) * Math.PI) / 180
    return { x: Math.sin(rad) * radius, y: -Math.cos(rad) * radius }
  }

  it('grows so 0 to 10 sit at least an item and a gap apart, and the clear item stays clear of 0 and 10', () => {
    const radius = dialRadius(PAINS.length)
    const centres = PAINS.map((_, i) => placeOf(i, radius))
    const gaps = centres.slice(1).map((c, i) => Math.hypot(c.x - centres[i].x, c.y - centres[i].y))
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(54)
    const clear = placeOf('clear', radius)
    const clearHalfWidth = 40
    for (const end of [centres[0], centres[10]]) expect(Math.abs(end.x - clear.x) - clearHalfWidth - 20).toBeGreaterThanOrEqual(20)
  })

  it('still fits whole on a 390 px wide phone', () => {
    const radius = dialRadius(PAINS.length)
    const { x } = dialCentre(20, 400, 390, 844, radius)
    expect(x - dialReach(radius)).toBeGreaterThanOrEqual(0)
    expect(x + dialReach(radius)).toBeLessThanOrEqual(390)
  })

  it('picks each score from the direction of the drag', () => {
    expect(PAINS.map((_, i) => dialChoice(placeOf(i, 60).x, placeOf(i, 60).y, PAINS))).toEqual(PAINS)
    expect(dialChoice(0, 60, PAINS)).toBe('clear')
  })
})

describe('a release that saves', () => {
  it('a flick released soon after the press saves nothing, as when scrolling past the control', () => {
    expect(isFlick({ pressedAt: 1000, fastAt: null }, 1150)).toBe(true)
  })

  it('a release while the thumb still moves fast saves nothing, however long the press', () => {
    expect(isFlick({ pressedAt: 1000, fastAt: 1450 }, 1480)).toBe(true)
  })

  it('a deliberate roll, held and slowed before letting go, saves', () => {
    expect(isFlick({ pressedAt: 1000, fastAt: null }, 1250)).toBe(false)
    expect(isFlick({ pressedAt: 1000, fastAt: 1100 }, 1300)).toBe(false)
  })

  it('counts more than a pixel a millisecond as fast', () => {
    expect([isFast(15, 5), isFast(15, 0), isFast(15, 40)]).toEqual([true, true, false])
  })
})
