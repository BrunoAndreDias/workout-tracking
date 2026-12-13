import { fileURLToPath } from 'node:url'
import { EVIDENCE_DIR, LOCAL_EVIDENCE_DIR } from '../shared/screenshots.ts'

export const REVIEW_PROMPT = fileURLToPath(new URL('./prompt.md', import.meta.url))

export const actionsReviewArgs = ({ prNumber, branch, baseRef }: { prNumber: string; branch: string; baseRef: string }) => ({
  SUBJECT: `pull request #${prNumber}, on the branch \`${branch}\``,
  BRANCH: branch,
  FIXED_POINT: `origin/${baseRef}`,
  SPEC: '/tmp/review-spec.md, the ticket the pull request closes',
  VERDICT: 'the file /tmp/review-verdict.md',
  LEFT: 'You will be asked for them as structured output afterwards. The workflow posts each one as an inline comment on its line and lists it in the verdict, so leave them out of your verdict text.',
  EVIDENCE_DIR,
  MISSING_SHOTS: 'the pull request body (`/tmp/pr-body.md`) opens with `⚠️ No screenshots`',
  EVIDENCE: [
    `When your fixes change the UI, save an \`after-<view>.png\` of each in ${EVIDENCE_DIR}/ too, and a \`before-<view>.png\` of the same view on the branch before your fix.`,
    'Embed no image in the verdict; name the view instead. The workflow uploads the screenshots in a comment with a table that puts each BEFORE on the left of its AFTER.',
    'You cannot edit the pull request body: its Summary, Verified, Decisions and Merge Danger stay as the implementer wrote them, so put what is new in the verdict.',
    'The workflow pushes your commits, posts the verdict as a review with your inline comments, and marks the pull request ready. It never approves.',
  ].join(' '),
})

export const localReviewArgs = (issue: { number: number; title: string; branch: string }, base: string) => ({
  SUBJECT: `the branch \`${issue.branch}\`, built for issue #${issue.number}, "${issue.title}"`,
  BRANCH: issue.branch,
  FIXED_POINT: base,
  SPEC: `issue #${issue.number}: read it with \`gh issue view ${issue.number} --comments\``,
  VERDICT: 'your final message',
  LEFT: 'List each one in the verdict under its axis, with its file and line, what it breaks and what decision it needs.',
  EVIDENCE_DIR: LOCAL_EVIDENCE_DIR,
  MISSING_SHOTS: `the diff touches \`src/ui/\` or \`src/styles/\` and \`${LOCAL_EVIDENCE_DIR}/\` holds no PNG`,
  EVIDENCE: `List each screenshot's path in \`${LOCAL_EVIDENCE_DIR}/\` in the verdict. The merger merges your branch next. Never push.`,
})
