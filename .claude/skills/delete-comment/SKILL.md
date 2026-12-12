---
name: delete-comment
description: Delete code comments and lower the comment ratchet. Sorts each comment as Tautology, Stale, Excuse or Decision Record, deletes it, files an issue for each Excuse and keeps a Decision Record only when it passes the ADR bar. Use for /delete-comment, "delete comments", or when the `no-comments` lint rule fires.
---

# Delete comments

Code in this repo has no comments. The `no-comments` oxlint rule (`lint/no-comments.mjs`) bans them, except lint and TypeScript directives. `lint/comment-baseline.json` lets each older file keep at most the comments it had, and that count only goes down.

This skill comes from the factory template in home-repo (`factory/template/.claude/skills/delete-comment`). Change it there, then sync.

## Scope

The user names the scope: a PR (`gh pr diff <n>`), a branch since `main`, a file or a directory. With none given, take the file with the highest count in `lint/comment-baseline.json`. In a PR or branch, the comments in scope are the ones its commits added or changed:

```sh
git blame -l -s <file>   # a comment line whose sha is in `git rev-list main..HEAD` is in scope
```

A comment block is in scope if any of its lines is. Work in a worktree on the target branch, and follow AGENTS.md there.

## Sort each comment

Read the code around each comment, then give it exactly one category:

| Category | It… | Action |
|---|---|---|
| Tautology | repeats what the name, type or code beside it already says | Delete it. |
| Stale | describes code, a field, a version or a behaviour that no longer exists | Delete it. |
| Excuse | explains away a hack: a cast, a skipped step, a duplicated rule, a "for now" | Delete it, and file an issue to fix the hack. |
| Decision Record | records a non-obvious choice: a number from research, a trade-off, why the obvious path was not taken | Keep its reason where the rules below send it, then delete it. |

When a comment mixes categories, split it: the decision follows the rules below, the excuse goes to an issue, the rest goes.

If a deleted Tautology leaves the code unclear, the name is wrong. Rename the function, field or constant instead of keeping the comment.

## Where a Decision Record goes

Most go nowhere. Write an ADR only when the decision passes all three tests:

1. It is hard to reverse, such as a stored format or a rule that loses data when it changes.
2. Someone reading the code would be surprised by it, or would undo it.
3. It came from a real trade-off: another option was weighed and lost.

Otherwise:

- A reason the code, a test, a lint message or a type already shows: write nothing.
- A rule future code must follow: add it to `CODING_STANDARDS.md`, or to the lint rule's message when a lint enforces it.
- A domain rule: add the sentence to `GLOSSARY.md`.

ADRs live in `docs/adr/`, numbered `0001-slug.md` upwards; create the folder if the repo has none. A short title stating the decision, then 1–3 sentences: the context, the choice and why. Add **Considered Options** or **Consequences** only when they matter.

Before writing one:

- If the glossary already states the decision, write no ADR. If the glossary nearly states it, add the missing sentence to the glossary instead.
- If an existing ADR covers the same decision or the same idea applied elsewhere, extend that ADR rather than writing a second one.
- Group comments about one decision into one ADR.

Cite `docs/research/` notes where the comment did.

## Excuses become issues

File one issue per hack:

```sh
gh issue create --label ready-for-agent --title "<what to fix>" --body "<problem, what to build, acceptance criteria>"
```

Quote the deleted comment and its file in the problem, and name the standard it breaks (`CODING_STANDARDS.md`, the AGENTS.md rules) when there is one. Mention the issue in the ADR when one covers the same code. A factory agent holds no GitHub token: it lists each issue as a follow-up instead.

## Finish

1. `npm run comments:ratchet` lowers `lint/comment-baseline.json` to the new counts. It refuses to raise one.
2. `npm run check`.
3. Commit the deletions, ADRs and baseline together: `chore(comments): delete <scope>'s comments`.
4. Report a table: each comment (file:line, first words), its category and what happened, plus the issues filed, the ADRs written and the comments left in the baseline.
