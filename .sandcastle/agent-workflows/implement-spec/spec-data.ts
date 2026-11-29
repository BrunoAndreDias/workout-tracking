import { z } from 'zod'

const comments = z.object({
  nodes: z.array(
    z.object({
      body: z.string(),
      createdAt: z.string(),
      authorAssociation: z.string(),
      author: z.object({ login: z.string() }).nullable(),
    }),
  ),
})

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
export type IssueComment = Spec['comments']['nodes'][number]
