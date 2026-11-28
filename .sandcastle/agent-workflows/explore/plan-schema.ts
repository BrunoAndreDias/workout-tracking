import { z } from 'zod'

export const VERDICTS = ['easy-call', 'needs-a-human', 'blocked'] as const

export const explorePlanSchema = z
  .strictObject({
    issues: z
      .array(
        z.strictObject({
          number: z.number().int().positive().describe('The issue this entry is for.'),
          tag: z.enum(VERDICTS).describe('The call. A duplicate takes the tag of the issue it duplicates.'),
          duplicate_of: z
            .number()
            .int()
            .positive()
            .optional()
            .describe('Only on a duplicate: the oldest issue in the batch it duplicates. That issue survives. Leave it out when this issue survives.'),
          comment: z.string().trim().min(1).describe('The Markdown comment to post on the issue, as it is, in English.'),
        }),
      )
      .describe('One entry per issue in the batch. Every issue exactly once.'),
  })
  .describe('The explore plan.')

export type ExplorePlan = z.infer<typeof explorePlanSchema>
