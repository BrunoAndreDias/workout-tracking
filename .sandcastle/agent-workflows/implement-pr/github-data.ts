import { z } from 'zod'

const login = z.object({ login: z.string() }).nullable()

export const reviewsSchema = z.array(
  z.object({
    id: z.number(),
    node_id: z.string(),
    user: login,
    body: z.string().nullable(),
    state: z.string(),
    author_association: z.string(),
    submitted_at: z.string().nullable().optional(),
    html_url: z.string().optional(),
  }),
)

export const threadsSchema = z.array(
  z.object({
    id: z.string(),
    isResolved: z.boolean(),
    isOutdated: z.boolean(),
    path: z.string(),
    line: z.number().nullable(),
    originalLine: z.number().nullable(),
    comments: z.object({
      nodes: z.array(
        z.object({
          id: z.string(),
          databaseId: z.number(),
          body: z.string(),
          createdAt: z.string(),
          author: login,
          authorAssociation: z.string(),
          pullRequestReview: z.object({ id: z.string() }).nullable(),
        }),
      ),
    }),
  }),
)

export const prCommentsSchema = z.array(
  z.object({
    id: z.string(),
    url: z.string().optional(),
    author: login,
    authorAssociation: z.string(),
    body: z.string(),
    createdAt: z.string(),
  }),
)

export type Review = z.infer<typeof reviewsSchema>[number]
export type Thread = z.infer<typeof threadsSchema>[number]
export type PrComment = z.infer<typeof prCommentsSchema>[number]

export const COLLABORATORS = ['OWNER', 'MEMBER', 'COLLABORATOR']

export const isCollaborator = (association: string): boolean => COLLABORATORS.includes(association)
