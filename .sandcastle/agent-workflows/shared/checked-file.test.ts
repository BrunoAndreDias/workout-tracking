import { describe, expect, it } from 'vitest'
import { checkFeedback, stillFailing } from './checked-file.ts'

const body = { path: '/tmp/pr-body.md', noun: 'pull request body', format: "the `pr-body` skill's template" }

describe('the feedback on a file that failed its check', () => {
  it('names the file, the retry and each problem, and asks for that file alone', () => {
    const feedback = checkFeedback(body, { problems: ['The body has no `## Verified` section.'], retry: 1, maxRetries: 2 })
    expect(feedback).toContain('## The pull request body failed its check (retry 1 of 2)')
    expect(feedback).toContain("`/tmp/pr-body.md` must follow the `pr-body` skill's template.")
    expect(feedback).toContain('- The body has no `## Verified` section.')
    expect(feedback).toContain('Change no code and make no commit: only the pull request body.')
  })

  it('counts the retries in the failure reason', () => {
    expect(stillFailing(body, ['a problem'], 1)).toBe('/tmp/pr-body.md still fails its check after 1 retry:\n\n- a problem')
    expect(stillFailing(body, ['a problem'], 2)).toBe('/tmp/pr-body.md still fails its check after 2 retries:\n\n- a problem')
  })
})
