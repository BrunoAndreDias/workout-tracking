import { fileURLToPath } from 'node:url'
import { EVIDENCE_DIR, LOCAL_EVIDENCE_DIR } from '../shared/screenshots.ts'

export const IMPLEMENT_PROMPT = fileURLToPath(new URL('./prompt.md', import.meta.url))

export const PR_BODY = '/tmp/pr-body.md'

export const PR_BODY_RULES = [
  `Write the pull request body to ${PR_BODY} with the \`pr-body\` skill, in its template: \`## Summary\`, \`## Verified\`, \`## Decisions\` and \`## Merge Danger\`.`,
  'Leave out its `Closes #<n>` line: the workflow adds it.',
  'Under Verified, say in a line per view what its BEFORE and AFTER show, naming the view as in its file name, and name the test that failed before and passes now.',
  'Embed no image. The workflow adds a table under Verified that puts each `before-<view>.png` on the left of its `after-<view>.png`.',
  'Under Decisions, list each call you made that the ticket did not settle, or write `None.`.',
  'Under Merge Danger, write `**Door:** one-way` or `**Door:** two-way` on a line of its own, then `**Blast Radius:**` and its description on one line, then `Callers outside the diff:` with each caller you found by searching the whole repo and what happens to it.',
  'Add a `## Follow-ups` section for anything the rules send to an issue.',
  'A script checks the body after you finish and sends you back what is missing.',
]

export const actionsImplementArgs = (branch: string) => ({
  BRANCH: branch,
  TICKET: '/tmp/ticket.md: the issue, then the comments from people with write access to this repo',
  EVIDENCE_DIR,
  FINISH: [...PR_BODY_RULES, 'The workflow pushes, opens the draft pull request and uploads the screenshots.'].join(' '),
})

export const localImplementArgs = (issue: { number: number; title: string; branch: string }) => ({
  BRANCH: issue.branch,
  TICKET: `issue #${issue.number}, "${issue.title}". Read it with \`gh issue view ${issue.number} --comments\`; if it names a parent issue, read that too`,
  EVIDENCE_DIR: LOCAL_EVIDENCE_DIR,
  FINISH: [
    'End with a short final message: what the ticket asked for, what you built, what you deliberately left out, the test that failed before and passes now,',
    `the path of each screenshot in \`${LOCAL_EVIDENCE_DIR}/\`, and a Follow-ups list for anything the rules send to an issue.`,
    'The reviewer reads your branch next. Leave the issue open.',
  ].join(' '),
})
