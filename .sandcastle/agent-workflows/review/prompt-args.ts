import { fileURLToPath } from 'node:url'

export const REVIEW_PROMPT = fileURLToPath(new URL('./prompt.md', import.meta.url))

export const actionsReviewArgs = ({ prNumber, branch, baseRef }: { prNumber: string; branch: string; baseRef: string }) => ({
  SUBJECT: `pull request #${prNumber}, on the branch \`${branch}\``,
  BRANCH: branch,
  FIXED_POINT: `origin/${baseRef}`,
  SPEC: '/tmp/review-spec.md, the ticket the pull request closes',
  VERDICT: 'the file /tmp/review-verdict.md',
  LEFT: 'You will be asked for them as structured output afterwards. The workflow posts each one as an inline comment on its line and lists it in the verdict, so leave them out of your verdict text.',
  EVIDENCE: [
    'When your fixes change the UI, save an after screenshot of each as a PNG in /tmp/evidence/,',
    'and reference it in the verdict by its absolute path, e.g. `![after](/tmp/evidence/after.png)`. The workflow uploads them.',
    'The workflow pushes your commits and marks the pull request ready once the verdict is posted.',
  ].join(' '),
})

export const localReviewArgs = (issue: { number: number; title: string; branch: string }, base: string) => ({
  SUBJECT: `the branch \`${issue.branch}\`, built for issue #${issue.number}, "${issue.title}"`,
  BRANCH: issue.branch,
  FIXED_POINT: base,
  SPEC: `issue #${issue.number}: read it with \`gh issue view ${issue.number} --comments\``,
  VERDICT: 'your final message',
  LEFT: 'List each one in the verdict under its axis, with its file and line, what it breaks and what decision it needs.',
  EVIDENCE: 'The merger merges your branch next. Never push.',
})
