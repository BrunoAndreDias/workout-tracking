# Task

You are on `{{RUN_BRANCH}}`. Merge each of these branches into it:

{{BRANCHES}}

They were built and reviewed for these issues:

{{ISSUES}}

For each branch:

1. `git merge <branch> --no-ff -m "Merge <branch>" -m "Closes #<number>"`,
   with that branch's issue number, so the issue closes when
   `{{RUN_BRANCH}}` reaches main.
2. On a conflict, read both sides and resolve it so both changes survive.
   Follow `AGENTS.md`: no comments in code, no file over 5000 tokens.
3. If a conflict shows the two changes do not fit together, fix that before
   the next branch.

When every branch is in, run `npm run check` once, fix what fails and commit
the fixes.

Never push, never close an issue, and never use port 5180 or the user's
database. Once everything you can merge is merged, reply
<promise>COMPLETE</promise>.
