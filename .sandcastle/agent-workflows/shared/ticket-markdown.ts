import { z } from 'zod'
import { isTrustedComment } from './trusted-comments.ts'

export const issueCommentSchema = z.object({
  body: z.string(),
  createdAt: z.string(),
  authorAssociation: z.string(),
  author: z.object({ login: z.string() }).nullable(),
})

export type IssueComment = z.infer<typeof issueCommentSchema>

export const issueSchema = z.object({
  number: z.number(),
  title: z.string(),
  body: z.string(),
  comments: z.array(issueCommentSchema),
})

export type Issue = z.infer<typeof issueSchema>

export const commentsSection = (comments: readonly IssueComment[]): string[] => {
  const shown = comments.filter(isTrustedComment)
  if (shown.length === 0) return []
  return ['## Comments', ...shown.map((comment) => `### ${comment.author?.login ?? 'ghost'} (${comment.createdAt})\n\n${comment.body.trim()}`)]
}

export const issueMarkdown = (issue: Issue): string => [`# Ticket #${issue.number}: ${issue.title}`, issue.body.trim(), ...commentsSection(issue.comments)].join('\n\n') + '\n'
