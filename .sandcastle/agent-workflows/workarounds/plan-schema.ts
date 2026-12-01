import { z } from 'zod'

export const MAX_ISSUES = 10

export const MAX_TITLE_CHARS = 80

export const workaroundsPlanSchema = z
  .strictObject({
    report: z.string().trim().min(1).describe("Markdown for the run's summary page: every pattern, new and known, then one line per area."),
    issues: z
      .array(
        z.strictObject({
          title: z.string().trim().min(1).max(MAX_TITLE_CHARS).describe('Imperative, naming the cause, not the symptom.'),
          body: z.string().trim().min(1).describe('The Markdown issue body, as it is, in English.'),
          humanOnly: z.boolean().describe('True when every occurrence is in `.github/` or `.sandcastle/`, which no factory agent may edit.'),
        }),
      )
      .max(MAX_ISSUES)
      .describe('At most ten new patterns, in rank order. Known patterns stay in the report.'),
  })
  .describe('The workaround hunter plan.')

export type WorkaroundsPlan = z.infer<typeof workaroundsPlanSchema>

export type PlanCheck = { readonly ok: true; readonly plan: WorkaroundsPlan } | { readonly ok: false; readonly problems: readonly string[] }

export const checkPlan = (text: string): PlanCheck => {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (error) {
    return { ok: false, problems: [`The plan is not JSON: ${error instanceof Error ? error.message : String(error)}`] }
  }
  const parsed = workaroundsPlanSchema.safeParse(json)
  if (parsed.success) return { ok: true, plan: parsed.data }
  return { ok: false, problems: parsed.error.issues.map((issue) => `${issue.path.join('.') || 'plan'}: ${issue.message}`) }
}
