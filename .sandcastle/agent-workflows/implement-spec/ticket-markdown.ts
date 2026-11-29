import { isCollaborator } from '../implement-pr/github-data.ts'
import { STATUS_MARKER } from '../implement-pr/select-feedback.ts'
import type { IssueComment, Spec, SubIssue } from './spec-data.ts'

const kept = (comments: IssueComment[]): IssueComment[] => comments.filter((comment) => isCollaborator(comment.authorAssociation) && !comment.body.includes(STATUS_MARKER))

const commentsSection = (comments: IssueComment[]): string[] => {
  const shown = kept(comments)
  if (shown.length === 0) return []
  return ['## Comments', ...shown.map((comment) => `### ${comment.author?.login ?? 'ghost'} (${comment.createdAt})\n\n${comment.body.trim()}`)]
}

const status = (issue: SubIssue, current: number): string => {
  if (issue.number === current) return '**this run**'
  if (issue.state === 'CLOSED') return 'closed, built on this branch or before it'
  const blockers = issue.blockedBy.nodes.filter((blocker) => blocker.state === 'OPEN').map((blocker) => `#${blocker.number}`)
  return blockers.length > 0 ? `open, waits on ${blockers.join(', ')}` : 'open, for a later run'
}

export const ticketMarkdown = (spec: Spec, subIssue: SubIssue): string =>
  [
    `# Sub-issue #${subIssue.number} of spec #${spec.number}: ${subIssue.title}`,
    subIssue.body.trim(),
    ...commentsSection(subIssue.comments.nodes),
    `# The spec, #${spec.number}: ${spec.title}`,
    'Context only. Build the sub-issue above, not the rest of the spec.',
    spec.body.trim(),
    ...commentsSection(spec.comments.nodes),
    "# The spec's sub-issues, in order",
    spec.subIssues.nodes.map((issue) => `- #${issue.number} ${issue.title}: ${status(issue, subIssue.number)}`).join('\n'),
  ].join('\n\n') + '\n'
