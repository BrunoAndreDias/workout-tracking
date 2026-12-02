import { z } from 'zod'

const threadCommentSchema = z.object({ author: z.string(), body: z.string(), createdAt: z.string(), toActOn: z.boolean() })

const threadFields = {
  id: z.string(),
  path: z.string(),
  line: z.number().nullable(),
  outdated: z.boolean(),
  comments: z.array(threadCommentSchema),
}

const selectedThreadSchema = z.object({ ...threadFields, replyTo: z.number() })

const contextThreadSchema = z.object({ ...threadFields, status: z.enum(['resolved', 'answered']) })

const contextEntrySchema = z.object({ author: z.string(), body: z.string(), at: z.string(), kind: z.string() })

const ownerRequestSchema = z.object({ author: z.string(), body: z.string(), at: z.string(), url: z.string().nullable() })

export const openCommentsSchema = z.object({
  act: z.literal(true),
  request: ownerRequestSchema.nullable(),
  threads: z.array(selectedThreadSchema),
  context: z.object({ entries: z.array(contextEntrySchema), threads: z.array(contextThreadSchema) }),
})

export type ThreadComment = z.infer<typeof threadCommentSchema>
export type SelectedThread = z.infer<typeof selectedThreadSchema>
export type ContextThread = z.infer<typeof contextThreadSchema>
export type ContextEntry = z.infer<typeof contextEntrySchema>
export type OwnerRequest = z.infer<typeof ownerRequestSchema>
export type OpenComments = z.infer<typeof openCommentsSchema>
