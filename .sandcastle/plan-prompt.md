# Issues

The open issues labelled `{{LABEL}}`:

<issues-json>

!`gh issue list --state open --label "{{LABEL}}" --limit 100 --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'`

</issues-json>

# Task

Build a dependency graph of these issues. Issue B is **blocked by** issue A
when:

- B needs code or data that A introduces;
- B and A change the same files, so building both at once would conflict
  (Treino's hot spots: `src/domain/workouts.ts`, `src/domain/stores.ts`,
  `src/ui/WorkoutView.tsx`, `GLOSSARY.md`);
- B depends on a decision or API shape that A settles.

An issue is **unblocked** when nothing open blocks it. A spec issue whose
work is split into other issues is never worked on itself.

Give each unblocked issue a branch named `sandcastle/issue-<number>-<slug>`.
Change nothing in the repository.

# Output

Reply with the plan as JSON inside `<plan>` tags:

<plan>
{"issues": [{"number": 42, "title": "Show the RIR Target on each set", "branch": "sandcastle/issue-42-rir-target-on-sets"}]}
</plan>

List only unblocked issues. If every issue is blocked, list the one with the
fewest or weakest blockers. With no issues, reply `<plan>{"issues": []}</plan>`.
