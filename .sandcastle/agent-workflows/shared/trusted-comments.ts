export const STATUS_MARKER = '<!-- factory:status -->'

export const TRUSTED_ASSOCIATIONS: readonly string[] = ['OWNER', 'MEMBER', 'COLLABORATOR']

export const isCollaborator = (association: string): boolean => TRUSTED_ASSOCIATIONS.includes(association)

type Comment = { readonly authorAssociation: string; readonly body: string }

export const isTrustedComment = (comment: Comment): boolean => isCollaborator(comment.authorAssociation) && !comment.body.includes(STATUS_MARKER)

type WithComments = { readonly comments: readonly Comment[] }

const withTrustedComments = <T extends WithComments>(issue: T): T => {
  if (!Array.isArray(issue.comments)) throw new Error('Each issue needs a comments array.')
  return { ...issue, comments: issue.comments.filter(isTrustedComment) }
}

export const keepTrustedComments = <T extends WithComments>(input: T | readonly T[]): T | T[] =>
  Array.isArray(input) ? input.map(withTrustedComments) : withTrustedComments(input as T)
