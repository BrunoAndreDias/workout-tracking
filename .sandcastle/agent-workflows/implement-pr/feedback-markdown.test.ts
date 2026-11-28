import { describe, expect, it } from 'vitest'
import { contextMarkdown, feedbackMarkdown } from './feedback-markdown.ts'
import type { RequestedChanges } from './select-feedback.ts'

const selection: RequestedChanges = {
  act: true,
  review: { id: 2, author: 'bruno', body: 'Rename the button.\nKeep the e2e check.', submittedAt: '2026-11-02T10:00:00Z', url: 'https://github.com/o/r/pull/9#pullrequestreview-2' },
  threads: [
    {
      id: 'PRRT_1',
      path: 'src/ui/Registo.tsx',
      line: 12,
      outdated: false,
      replyTo: 11,
      comments: [
        { author: 'bot', body: 'Missing test', createdAt: '2026-11-01T10:00:00Z', inReview: false },
        { author: 'bruno', body: 'Add it', createdAt: '2026-11-02T10:00:00Z', inReview: true },
      ],
    },
  ],
  context: { entries: [{ author: 'bruno', body: 'Old ask', at: '2026-11-01T10:00:00Z', kind: 'review, COMMENTED' }], threads: [] },
}

describe('feedbackMarkdown', () => {
  it('quotes the body and names each thread by the id the agent answers with', () => {
    const text = feedbackMarkdown(selection)

    expect(text).toContain('> Rename the button.\n> Keep the e2e check.')
    expect(text).toContain('### Thread `PRRT_1` on `src/ui/Registo.tsx:12`')
    expect(text).toContain('**To act on.** bruno, 2026-11-02T10:00:00Z:\n\n> Add it')
    expect(text).not.toContain('**To act on.** bot')
  })

  it('keeps the rest of the conversation apart, as context only', () => {
    const text = contextMarkdown(selection)

    expect(text).toContain('context only, change nothing for it')
    expect(text).toContain('### bruno (review, COMMENTED), 2026-11-01T10:00:00Z\n\n> Old ask')
    expect(text).not.toContain('To act on')
  })
})
