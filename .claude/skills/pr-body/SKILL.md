---
name: pr-body
description: "Use when writing or rewriting a PR body."
metadata:
  credits:
    - "Matt Pocock's pr skill (mattpocock-skills v1.3.2, MIT, see LICENSE)"
    - "Dex Horthy's show-me skill (Humanlayer): https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md"
    - "The Verified and Source sections follow Ray Amjad's task-lifecycle (ray-amjad/skills, MIT)"
---

Use this template for writing the PR body:

```markdown
Closes #<n>

## Summary

<diagram, diff-sketch, or tree>

## Verified

- **<flow>:** <outcome> — <evidence>
  **Before:** <screenshot/output/failing test run>
  **After:** <screenshot/output/passing test run>

Checks run: <commands, each with its result>. Not run locally: <named, or "none">.

## Decisions

- <a call made without the owner, with the recommended answer>

## Merge Danger

**Door:** <one-way or two-way>

<optional: description>

**Blast Radius:** <one-word description>

Callers outside the diff: <each one checked, and what happens to it>

<optional: potential ramifications of merge>
```

## Sections

Skip all preambles and keep prose brief. Use the user's domain language from `GLOSSARY.md`.

### Source

Open with `Closes #<n>` for the issue the PR answers. With no issue, write `Source:` and the ask or spec in one line.

### Summary

Pick the smallest view that makes the key point clear.

- Show logic or an algorithm as pseudocode:

```text
on(save)
  if content is unchanged
    return cached result
  write new content
  return fresh result
```

- Show runtime control flow as a call tree:

```text
submitForm
  createSession
    persistPrompt
    launchAgent
  navigateToSession
```

- Show UI structure as a component tree, including state and module boundaries that matter:

```text
<SessionPage> (apps/example/src/routes/session.tsx)
  useSessionEvents()
  <SessionToolbar>
    <RunSkillButton> (packages/ui)
```

- Show file responsibility or a broad refactor as a shallow file tree:

```text
src/
├── commands/       # parses user actions
├── sessions/       # owns session state
└── transport/      # sends API requests
```

- Show component interaction, control flow, or data flow with Mermaid:

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant Daemon
    User->>UI: choose command
    UI->>Daemon: send expanded prompt
    Daemon-->>UI: stream result
```

- Use `diff` when the point is what changes and the surrounding shape already exists. Match the diff shape to the topic.

For a component change:

```diff
 <SessionPage>
   useSessionEvents()
   <SessionToolbar>
+    <RunSkillButton />
   <SessionTimeline>
+    <SkillResultCard />
```

For a file-layout change:

```diff
 src/
 ├── commands/
+│   └── show-me.ts       # expands the slash command
 ├── sessions/
-└── transport.ts
+└── transport/
+    ├── client.ts
+    └── stream.ts
```

For a call-tree or call-stack change:

```diff
 submitForm
   createSession
     persistPrompt
+    expandSkillMention
     launchAgent
-  navigateToSession
+  navigateToSession
+    subscribeToEvents
```

For a state or control-flow change:

```diff
 on(save)
-  write content
+  if content is unchanged
+    return cached result
+  write new content
+  invalidate cache
```

- Show the whole block when most of it is new, when omitted context would hide ownership or order, or when the user needs a copyable target shape:

```ts
function expandSkill(command: string): string {
  const skillName = command.slice(1);
  return `use the ${skillName} skill`;
}
```

#### Guidance

Place each visual next to the short text it supports. Keep only the calls, files, props, states, and boundaries needed to answer the user's current question or the options to resolve the current discussion point.

You may use one of these, you may use several, it is unlikely you will use all of them. Use your judgement and don't overwhelm the user.

### Verified

Concrete evidence that the change works: one entry per changed flow, in order. Keep the heading exactly `## Verified`: scripts and other skills find the section by it.

- Until the flows are verified, the section is the single line `Not verified — pending`.
- Each entry names the flow, its outcome (`passed`, `passed` with defects, `ran_wrong`, `could_not_boot`, `unreachable_state`), and the evidence. When a separate checker judged the flow, write its outcome as given, never rounded up.
- Show a before and after. Screenshots are S-tier - when the environment is set up for it and the change is visual. Execution-based evidence is A-tier. Test results, console output. Show the exact test that now fails and passes, using pseudocode.
- End with the checks that ran (the commands and their results) and any check that could not run locally, named.

### Decisions

The calls made without the owner, each with the answer chosen and why, and any open question with a recommended answer. Write `None.` when there are none.

### Merge Danger

Describe whether it's a one-way or two-way door. You can walk back through two-way doors, but not one-way doors. A PR that is cheap to roll back is lower risk. Changes that involve destructive actions or hard-to-reverse decisions are one-way doors.

The blast radius is the potential impact or scope of the changes introduced by this PR. Consider all possibilities. Examples are layout shift, breakages for consumers, mobile responsiveness, etc.

Search the whole repo, not only the diff, for callers of every changed function, file, flag and environment variable: scripts, CI, agent workflows and docs. List each one under `Callers outside the diff`, with what happens to it after the merge.
