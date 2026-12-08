import { describe, expect, it } from 'vitest'
import { parseFeedbackEnabled, parseFeedbackReply } from './feedbackReplies.ts'

describe('parseFeedbackReply', () => {
  it('reads an issue URL, an error, or both', () => {
    expect(parseFeedbackReply({ issueUrl: 'https://example.test/issues/1' })).toEqual({ issueUrl: 'https://example.test/issues/1', error: null })
    expect(parseFeedbackReply({ error: 'Diz o que aconteceu.' })).toEqual({ issueUrl: null, error: 'Diz o que aconteceu.' })
    expect(parseFeedbackReply({ issueUrl: 'https://example.test/issues/1', error: 'X' })).toEqual({ issueUrl: 'https://example.test/issues/1', error: 'X' })
  })

  it('refuses anything else, an empty issue URL included', () => {
    for (const body of [null, 'x', 3, [], {}, { issueUrl: 1 }, { issueUrl: '' }, { error: null }, { enabled: true }]) expect(parseFeedbackReply(body)).toBeNull()
  })
})

describe('parseFeedbackEnabled', () => {
  it('reads whether the server files feedback', () => {
    expect(parseFeedbackEnabled({ enabled: true })).toBe(true)
    expect(parseFeedbackEnabled({ enabled: false })).toBe(false)
  })

  it('refuses a reply without a true or false enabled', () => {
    for (const body of [null, true, [], {}, { enabled: 'true' }, { enabled: 1 }, { issueUrl: 'https://example.test/issues/1' }]) expect(parseFeedbackEnabled(body)).toBeNull()
  })
})
