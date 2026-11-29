import type { Spec, SubIssue } from './spec-data.ts'

export type Choice = { readonly act: true; readonly subIssue: SubIssue } | { readonly act: false; readonly refusal: string }

const RETRY = 'then re-add `agent:implement` to the spec.'

const openBlockers = (issue: SubIssue): string => {
  const named = issue.blockedBy.nodes.filter((blocker) => blocker.state === 'OPEN').map((blocker) => `#${blocker.number}`)
  const count = issue.issueDependenciesSummary.blockedBy
  return named.length === count ? named.join(', ') : `${count} open issues`
}

export const nextSubIssue = (spec: Spec): Choice => {
  const { totalCount, nodes } = spec.subIssues
  if (nodes.length === 0) return { act: false, refusal: 'the spec has no sub-issues, so there is nothing to build.' }
  if (totalCount > nodes.length) return { act: false, refusal: `the spec has ${totalCount} sub-issues and the factory reads only the first ${nodes.length}. Split it into smaller specs, ${RETRY}` }

  const nested = nodes.find((issue) => issue.subIssuesSummary.total > 0)
  if (nested) return { act: false, refusal: `sub-issue #${nested.number} has sub-issues of its own. The factory builds a spec one level deep: make every sub-issue a leaf, ${RETRY}` }

  const open = nodes.filter((issue) => issue.state === 'OPEN')
  if (open.length === 0) return { act: false, refusal: `every sub-issue is already closed, so there is nothing to build. Reopen one or add a new one, ${RETRY}` }

  const startable = open.find((issue) => issue.issueDependenciesSummary.blockedBy === 0)
  if (startable) return { act: true, subIssue: startable }

  const waiting = open.map((issue) => `#${issue.number} waits on ${openBlockers(issue)}`).join('; ')
  return { act: false, refusal: `every open sub-issue is blocked by an open issue (${waiting}). Close the blockers or remove the links, ${RETRY}` }
}

const MAX_SLUG = 40

export const slug = (title: string): string =>
  title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_SLUG)
    .replace(/^-+|-+$/g, '')

export const specBranch = (number: number, title: string, remoteBranches: string[]): { readonly name: string; readonly resume: boolean } => {
  const bare = `spec/${number}`
  const existing = remoteBranches.filter((branch) => branch === bare || branch.startsWith(`${bare}-`)).sort()[0]
  if (existing) return { name: existing, resume: true }
  const words = slug(title)
  return { name: words ? `${bare}-${words}` : bare, resume: false }
}
