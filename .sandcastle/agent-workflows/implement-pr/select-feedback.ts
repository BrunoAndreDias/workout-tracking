import { isCollaborator } from './github-data.ts'
import type { PrComment, Review, Thread } from './github-data.ts'

export const STATUS_MARKER = '<!-- factory:status -->'

export type ThreadComment = { readonly author: string; readonly body: string; readonly createdAt: string; readonly inReview: boolean }

export type SelectedThread = {
  readonly id: string
  readonly path: string
  readonly line: number | null
  readonly outdated: boolean
  readonly replyTo: number
  readonly comments: readonly ThreadComment[]
}

export type ContextThread = Omit<SelectedThread, 'replyTo'> & { readonly resolved: boolean }

export type ContextEntry = { readonly author: string; readonly body: string; readonly at: string; readonly kind: string }

export type RequestedChanges = {
  readonly act: true
  readonly review: { readonly id: number; readonly author: string; readonly body: string; readonly submittedAt: string; readonly url: string | null }
  readonly threads: readonly SelectedThread[]
  readonly context: { readonly entries: readonly ContextEntry[]; readonly threads: readonly ContextThread[] }
}

export type Selection = RequestedChanges | { readonly act: false; readonly refusal: string }

export type Fetched = { readonly reviews: readonly Review[]; readonly threads: readonly Thread[]; readonly comments: readonly PrComment[] }

const who = (user: { login: string } | null): string => user?.login ?? 'ghost'

const latestRequestedChanges = (reviews: readonly Review[]): Review | undefined =>
  reviews
    .filter((review) => review.state === 'CHANGES_REQUESTED' && isCollaborator(review.author_association))
    .toSorted((a, b) => (a.submitted_at ?? '').localeCompare(b.submitted_at ?? '') || a.id - b.id)
    .at(-1)

const threadComments = (thread: Thread, reviewNodeId: string): ThreadComment[] =>
  thread.comments.nodes
    .filter((comment) => isCollaborator(comment.authorAssociation))
    .map((comment) => ({
    author: who(comment.author),
    body: comment.body,
    createdAt: comment.createdAt,
    inReview: comment.pullRequestReview?.id === reviewNodeId,
  }))

const shape = (thread: Thread, reviewNodeId: string) => ({
  id: thread.id,
  path: thread.path,
  line: thread.line ?? thread.originalLine,
  outdated: thread.isOutdated,
  comments: threadComments(thread, reviewNodeId),
})

const contextEntries = ({ reviews, comments }: Fetched, chosen: Review): ContextEntry[] => [
  ...reviews
    .filter((review) => review.id !== chosen.id && isCollaborator(review.author_association) && review.body?.trim())
    .map((review) => ({ author: who(review.user), body: review.body ?? '', at: review.submitted_at ?? '', kind: `review, ${review.state}` })),
  ...comments
    .filter((comment) => isCollaborator(comment.authorAssociation) && !comment.body.includes(STATUS_MARKER))
    .map((comment) => ({ author: who(comment.author), body: comment.body, at: comment.createdAt, kind: 'comment' })),
]

export function selectFeedback(fetched: Fetched): Selection {
  const review = latestRequestedChanges(fetched.reviews)
  if (!review)
    return {
      act: false,
      refusal: 'this pull request has no "Request changes" review from a collaborator. Submit one with the comments to fix, then add `agent:implement` again.',
    }

  const inReview = (thread: Thread) => thread.comments.nodes.some((comment) => comment.pullRequestReview?.id === review.node_id)
  const threads = fetched.threads
    .filter((thread) => !thread.isResolved && inReview(thread) && thread.comments.nodes.length > 0)
    .map((thread) => ({ ...shape(thread, review.node_id), replyTo: thread.comments.nodes[0].databaseId }))
  const body = review.body?.trim() ?? ''

  if (!body && threads.length === 0)
    return {
      act: false,
      refusal: `the latest "Request changes" review, by ${who(review.user)}, has nothing left to act on: its body is empty and every one of its comments is resolved.`,
    }

  const selected = new Set(threads.map((thread) => thread.id))
  return {
    act: true,
    review: { id: review.id, author: who(review.user), body, submittedAt: review.submitted_at ?? '', url: review.html_url ?? null },
    threads,
    context: {
      entries: contextEntries(fetched, review),
      threads: fetched.threads
        .filter((thread) => !selected.has(thread.id) && thread.comments.nodes.length > 0)
        .map((thread) => ({ ...shape(thread, review.node_id), resolved: thread.isResolved })),
    },
  }
}
