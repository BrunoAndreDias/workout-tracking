Your inputs:
- `/tmp/hunt/known-issues.json`: every issue the daily hunters filed, labelled `agent:improvement:workaround` or `agent:improvement:pattern`, that is still open (`status: "open"`) or that the owner closed as not planned (`status: "declined"`). Each one carries its `label`.
- `/tmp/hunt/room.txt`: how many new issues this run may file.
- The repository, checked out at `main`.

Read `AGENTS.md`, `CODING_STANDARDS.md` and `GLOSSARY.md` first.

1. **SURVEY.** Split the tracked files into exactly four areas of similar size, and run four subagents, one per area, in parallel. That is the whole subagent budget for the run: four, each spawned once, and each one reads its area itself. A good split:
   - `src/domain`
   - the rest of `src`: `src/ui`, `src/design-system`, `src/modules`, `src/styles` and the files directly in `src`
   - `server`, `scripts`, `lint` and `perf`
   - `e2e`, `.sandcastle`, `.githooks`, `.github`, `.claude`, `docs`, `public` and the config files at the root

   Give each subagent the definitions above, its area, and this instruction: read every file in the area, and return every finding. The step is done when every tracked file belongs to exactly one area and all four subagents have returned.

2. **GROUP.** Merge the findings into patterns. Count the occurrences of each pattern from the findings, and give a file:line for each one. A pattern spans areas: the same cause or concern found by two subagents is one pattern.

3. **CHECK AGAINST KNOWN ISSUES.** A pattern that an issue in `known-issues.json` already describes is **known**, whatever its label and whether its status is open or declined. Record its issue number, its status and its current count, and file nothing new for it. A declined pattern is one the owner chose to keep.

4. **RECOMMEND.** For each new pattern, write two or three ways to fix it, and pick one. For each way, say what it changes, its blast radius, and whether it is a one-way or two-way door. A change to stored data, to the database schema, or to one of AGENTS.md's settled product decisions is a one-way door. Say so first, and loudly.

5. **RANK.** Order the new patterns by harm × occurrences. The top five, or fewer when `room.txt` says less, become issues. The rest stay in the report.

Your output is the structured plan you will be asked for:
- `report`: Markdown for the run's summary page. Every pattern, new and known, as one table row with its rank, its count, and its issue number and status, or "new". Below the table, one line for each of the four areas saying how many files it read.
- `issues`: at most five and at most the number in `room.txt`, one per new pattern, in rank order. Each has a `title` (imperative, under 80 characters, naming the cause, not the symptom) and a `body` in this order:
  - what the pattern is, and its cause;
  - the occurrences, as file:line, with the count;
  - the recommended fix, then the alternatives;
  - the blast radius and the door;
  - the open questions a human has to settle. An empty list is a claim, and usually a wrong one.

  Each issue also has `humanOnly`: true when every occurrence is in `.github/` or `.sandcastle/`. No factory agent may edit those, so the workflow labels the issue `needs-a-human`.

You and your subagents only read. The plan is the whole of your work: the workflow checks it, files the issues and writes the summary.
