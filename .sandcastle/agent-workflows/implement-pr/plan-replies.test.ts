import { describe, expect, it } from 'vitest'
import { planReplies, UNANSWERED } from './plan-replies.ts'
import type { SelectedThread } from './select-feedback.ts'

const thread = (id: string, replyTo: number): SelectedThread => ({ id, path: 'src/a.ts', line: 1, outdated: false, replyTo, comments: [] })

describe('planReplies', () => {
  it('answers every selected thread once, on its first comment, and drops replies to threads it was not given', () => {
    const output = {
      replies: [
        { thread: 'T2', body: 'Renamed in abc123.' },
        { thread: 'T9', body: 'Resolved this other thing too.' },
        { thread: 'T2', body: 'A second answer.' },
      ],
      summary: 'Done.',
    }

    expect(planReplies([thread('T1', 11), thread('T2', 22)], output)).toEqual({
      replies: [
        { thread: 'T1', replyTo: 11, body: UNANSWERED, answered: false },
        { thread: 'T2', replyTo: 22, body: 'Renamed in abc123.', answered: true },
      ],
      unknown: ['T9'],
    })
  })
})
