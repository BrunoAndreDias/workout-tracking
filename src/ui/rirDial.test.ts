import { describe, expect, it } from 'vitest'
import { dialCentre, dialChoice } from './rirDial.ts'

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
    expect(dialCentre(380, 20, 390, 844)).toEqual({ x: 390 - 114, y: 114 })
    expect(dialCentre(200, 400, 390, 844)).toEqual({ x: 200, y: 400 })
  })
})
