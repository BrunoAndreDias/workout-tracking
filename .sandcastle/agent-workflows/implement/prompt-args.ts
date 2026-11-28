import { fileURLToPath } from 'node:url'

export const IMPLEMENT_PROMPT = fileURLToPath(new URL('./prompt.md', import.meta.url))

export const actionsImplementArgs = (branch: string) => ({
  BRANCH: branch,
  TICKET: '/tmp/ticket.md: the issue, then the comments from people with write access to this repo',
  FINISH: [
    'Write /tmp/pr-body.md: what the ticket asked for, what you built, what you deliberately left out, and how you checked it.',
    'When the change shows in the UI, save a before and an after screenshot as PNGs in /tmp/evidence/, and reference each in the body by its absolute path,',
    'e.g. `![after](/tmp/evidence/after.png)`. The workflow pushes, opens the draft pull request and uploads the screenshots.',
  ].join(' '),
})

export const localImplementArgs = (issue: { number: number; title: string; branch: string }) => ({
  BRANCH: issue.branch,
  TICKET: `issue #${issue.number}, "${issue.title}". Read it with \`gh issue view ${issue.number} --comments\`; if it names a parent issue, read that too`,
  FINISH: 'End with a short final message: what the ticket asked for, what you built and what you deliberately left out. The reviewer reads your branch next. Leave the issue open.',
})
