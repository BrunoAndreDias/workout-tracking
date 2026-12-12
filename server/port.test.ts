import { describe, expect, it } from 'vitest'
import { parsePort } from './port.ts'

describe('parsePort', () => {
  it.each([['1', 1], ['65535', 65535]])('takes the edge port %j', (text, port) => {
    expect(parsePort('--port', text)).toBe(port)
  })

  it.each(['abc', '', '0', '1.5', '-1', '65536'])('refuses %j', (text) => {
    expect(() => parsePort('PORT', text)).toThrow(`PORT needs a whole number from 1 to 65535, not ${JSON.stringify(text)}`)
  })

  it('names the label it was given', () => {
    expect(() => parsePort('E2E_PORT', ' ')).toThrow('E2E_PORT needs a whole number from 1 to 65535, not " "')
  })
})
