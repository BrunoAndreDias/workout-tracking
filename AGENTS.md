# Treino

A single-user workout log in European Portuguese: Workout Plans, the sets of each session, and Material. `GLOSSARY.md` holds the domain vocabulary. Use its terms in code. `README.md` covers running the app and reaching it from the iPhone.

Land work from a local session with `npm run ship -- -m "message"` (or `-F <file>`). It commits everything, merges `origin/main`, runs `npm run check` once, pushes, and opens the PR or prints the open one. On a conflict or a failed check it stops before pushing: fix, then run it again. `npm run check` is the full check, 2 to 3 minutes. There is no CI.

`npm run perf` measures load and interaction times on a year of history and rewrites `perf/STATUS.md`. Run it after a change that could affect speed, and commit `perf/` with the change.

Factory work (`.sandcastle/`, `.github/workflows/agent-*.yml`, `.github/actions/`): read `docs/software-factory.md` first. Those files render from the template in home-repo (`~/Desktop/home-repo/factory/README.md`), so change the factory there and sync it. An agent building an issue leaves `.github/` and `.sandcastle/` alone.

Before merging, review the diff against `CODING_STANDARDS.md`.

## Agent skills

Issues live in this repo's GitHub Issues, through the `gh` CLI (`docs/agents/issue-tracker.md`). Specs, tickets and plans are GitHub issues too: publish them there without asking where, and write a local file only when the user asks for one. Only `ready-for-agent` and `ready-for-human` are labels (`docs/agents/triage-labels.md`). Single-context domain docs: `GLOSSARY.md`, `docs/glossary-storage.md`, `docs/glossary-material.md`, `docs/glossary-rest.md` and `docs/adr/` (`docs/agents/domain.md`).

## Rules

These are the rules no check enforces. When the user corrects a mistake, fix it and add a row. A row that gets broken again moves into a lint, a type or a test in the same change, and leaves this table.

| Rule | Why no check |
|---|---|
| Tests and agents never write to the user's database. To show the user a change, run `npm run show` in the worktree: it copies the database read-only and opens the app on the copy, on a free port. Never start `npm run dev`, which is the user's own server on port 5180 and their real data. Stop `show` with verify-treino's `cleanup.sh <RUN_DIR>`. | The test servers refuse the real database; `npm run dev` is the user's and must keep it. |
| A behaviour change updates the lines of the verify-treino feature map (`.claude/skills/verify-treino/features/`) and the glossaries that describe it. | Judging which line describes a change. `npm run lint:stale-docs` only catches a line that names UI wording the branch removed. |
| Don't change settled product decisions without asking: Início and Treino in a bottom bar on phones, hidden while a session is open in the focus view (below 900 px a Workout Session opens in a view of its own), and from 900 px in a sidebar that folds into a rail and lists Treino's `Registo`, `Plano de treino` and `Material`; Treino with those three tabs; no Apple Watch or Health data; Portuguese UI. | Judgment. |
| In a new worktree, run `scripts/link-node-modules.sh` before any npm script. | The hooks and `npm run ship` run it, but a script run by hand before them does not. |
