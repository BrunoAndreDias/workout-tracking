import { FINDING_MARKER } from '../shared/common.ts'
import { isCollaborator } from './github-data.ts'
import type { PrComment, Review, Thread } from './github-data.ts'

export const STATUS_MARKER = '<!-- factory:status -->'
export const REPLY_MARKER = '<!-- factory:reply -->'

export type ThreadComment = { readonly author: string; readonly body: string; readonly createdAt: string; readonly toActOn: boolean }

export type SelectedThread = {
  readonly id: string
  readonly path: string
  readonly line: number | null
  readonly outdated: boolean
  readonly replyTo: number
  readonly comments: readonly ThreadComment[]
}

export type ContextThread = Omit<SelectedThread, 'replyTo'> & { readonly status: 'resolved' | 'answered' }

export type ContextEntry = { readonly author: string; readonly body: string; readonly at: string; readonly kind: string }

export type OwnerRequest = { readonly author: string; readonly body: string; readonly at: string; readonly url: string | null }

export type OpenComments = {
  readonly act: true
  readonly request: OwnerRequest | null
  readonly threads: readonly SelectedThread[]
  readonly context: { readonly entries: readonly ContextEntry[]; readonly threads: readonly ContextThread[] }
}

export type Selection = OpenComments | { readonly act: false; readonly refusal: string }

export type Fetched = {
  readonly reviews: readonly Review[]
  readonly threads: readonly Thread[]
  readonly comments: readonly PrComment[]
  readonly requestId?: string
}

type Node = Thread['comments']['nodes'][number]

const who = (user: { login: string } | null): string => user?.login ?? 'ghost'

const isFactory = (comment: Node): boolean => comment.body.includes(REPLY_MARKER) || comment.body.includes(FINDING_MARKER)

const collaboratorComments = (thread: Thread): Node[] => thread.comments.nodes.filter((comment) => isCollaborator(comment.authorAssociation))

const isOpen = (thread: Thread): boolean => {
  const last = collaboratorComments(thread).at(-1)
  return !thread.isResolved && last !== undefined && !isFactory(last)
}

const shape = (thread: Thread) => {
  const comments = collaboratorComments(thread)
  const lastReply = comments.findLastIndex(isFactory)
  return {
    id: thread.id,
    path: thread.path,
    line: thread.line ?? thread.originalLine,
    outdated: thread.isOutdated,
    comments: comments.map((comment, i) => ({ author: who(comment.author), body: comment.body, createdAt: comment.createdAt, toActOn: i > lastReply })),
  }
}

const ownerRequest = ({ comments, requestId }: Fetched): OwnerRequest | null => {
  const comment = comments.find((c) => c.id === requestId && isCollaborator(c.authorAssociation))
  return comment ? { author: who(comment.author), body: comment.body.trim(), at: comment.createdAt, url: comment.url ?? null } : null
}

const contextEntries = ({ reviews, comments, requestId }: Fetched): ContextEntry[] => [
  ...reviews
    .filter((review) => isCollaborator(review.author_association) && review.body?.trim())
    .map((review) => ({ author: who(review.user), body: review.body ?? '', at: review.submitted_at ?? '', kind: `review, ${review.state}` })),
  ...comments
    .filter((comment) => comment.id !== requestId && isCollaborator(comment.authorAssociation) && !comment.body.includes(STATUS_MARKER))
    .map((comment) => ({ author: who(comment.author), body: comment.body, at: comment.createdAt, kind: 'comment' })),
]

export function selectFeedback(fetched: Fetched): Selection {
  const open = fetched.threads.filter(isOpen)
  if (open.length === 0)
    return {
      act: false,
      refusal:
        'this pull request has no open comment thread: each one is resolved, or its last comment is a finding or an answer from this factory. Reply in a thread or start a new one, then ask again.',
    }

  const threads = open.map((thread) => ({ ...shape(thread), replyTo: thread.comments.nodes[0].databaseId }))
  const selected = new Set(threads.map((thread) => thread.id))
  return {
    act: true,
    request: ownerRequest(fetched),
    threads,
    context: {
      entries: contextEntries(fetched),
      threads: fetched.threads
        .filter((thread) => !selected.has(thread.id) && collaboratorComments(thread).length > 0)
        .map((thread) => ({ ...shape(thread), status: thread.isResolved ? ('resolved' as const) : ('answered' as const) })),
    },
  }
}
