import { z } from 'zod'

export const mergeSchema = z
  .strictObject({
    safeToMerge: z
      .boolean()
      .describe('true when every conflict kept both intents, or the PR goal settled it, and npm run check passed. false when a person must decide, and the PR then stays open.'),
    comment: z
      .string()
      .trim()
      .min(1)
      .describe(
        'A Markdown comment for the pull request: each conflicting file, what each side wanted and how you resolved it, and any call a person should check. When safeToMerge is false, what they must decide.',
      ),
  })
  .describe('How the conflicts with main were resolved.')

export type MergeOutput = z.infer<typeof mergeSchema>
