import { z } from 'zod'
import { issueCommentSchema } from '../shared/ticket-markdown.ts'

const comments = z.object({ nodes: z.array(issueCommentSchema) })

const subIssue = z.object({
  number: z.number(),
  title: z.string(),
  body: z.string(),
  state: z.enum(['OPEN', 'CLOSED']),
  subIssuesSummary: z.object({ total: z.number() }),
  issueDependenciesSummary: z.object({ blockedBy: z.number() }),
  blockedBy: z.object({ nodes: z.array(z.object({ number: z.number(), state: z.enum(['OPEN', 'CLOSED']) })) }),
  comments,
})

export const specSchema = z.object({
  number: z.number(),
  title: z.string(),
  body: z.string(),
  comments,
  subIssues: z.object({ totalCount: z.number(), nodes: z.array(subIssue) }),
})

export type Spec = z.infer<typeof specSchema>
export type SubIssue = Spec['subIssues']['nodes'][number]
