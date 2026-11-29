import { describe, expect, it } from 'vitest'
import { contextMarkdown, feedbackMarkdown } from './feedback-markdown.ts'
import type { OpenComments } from './select-feedback.ts'

const selection: OpenComments = {
  act: true,
  request: { author: 'bruno', body: 'Address the comments.\nKeep the e2e check.', at: '2026-11-02T10:00:00Z', url: 'https://github.com/o/r/pull/9#issuecomment-2' },
  threads: [
    {
      id: 'PRRT_1',
      path: 'src/ui/Registo.tsx',
      line: 12,
      outdated: false,
      replyTo: 11,
      comments: [
        { author: 'bot', body: 'Missing test', createdAt: '2026-11-01T10:00:00Z', toActOn: false },
        { author: 'bruno', body: 'Add it', createdAt: '2026-11-02T10:00:00Z', toActOn: true },
      ],
    },
  ],
  context: {
    entries: [{ author: 'bruno', body: 'Old ask', at: '2026-11-01T10:00:00Z', kind: 'review, COMMENTED' }],
    threads: [{ id: 'PRRT_2', path: 'src/App.tsx', line: 3, outdated: false, status: 'answered', comments: [{ author: 'bruno', body: 'Done', createdAt: '2026-11-01T10:00:00Z', toActOn: false }] }],
  },
}

describe('feedbackMarkdown', () => {
  it('quotes the owner request and names each thread by the id the agent answers with', () => {
    const text = feedbackMarkdown(selection)

    expect(text).toContain('> Address the comments.\n> Keep the e2e check.')
    expect(text).toContain('### Thread `PRRT_1` on `src/ui/Registo.tsx:12`')
    expect(text).toContain('**To act on.** bruno, 2026-11-02T10:00:00Z:\n\n> Add it')
    expect(text).not.toContain('**To act on.** bot')
  })

  it('says a label run has no request of its own', () => {
    expect(feedbackMarkdown({ ...selection, request: null })).toContain('_By label: act on the open threads._')
  })

  it('keeps the rest of the conversation apart, as context only', () => {
    const text = contextMarkdown(selection)

    expect(text).toContain('context only, change nothing for it')
    expect(text).toContain('### bruno (review, COMMENTED), 2026-11-01T10:00:00Z\n\n> Old ask')
    expect(text).toContain('### Thread `PRRT_2` on `src/App.tsx:3`, answered, waiting on the owner')
    expect(text).not.toContain('To act on')
  })
})
