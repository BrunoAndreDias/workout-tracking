# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase. This repo is single-context.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root, and each `docs/glossary-*.md` it links to (here `docs/glossary-storage.md`, for the storage terms, `docs/glossary-material.md`, for Material and Locais, `docs/glossary-notes.md`, for the notes, `docs/glossary-progression.md`, for the RIR Target, the Suggested Target, Progressão (Nível, Passo de carga, Faixa), the start picker and Light Weeks, and `docs/glossary-volume.md`, for how training volume is counted, and `docs/glossary-rest.md`, for the Rest and the Settings, `docs/glossary-focus.md`, for the phone view of a session, and `docs/glossary-superset.md`, for Exercises done in turn).
- **`docs/adr/`**: read ADRs that touch the area you're about to work in.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (kg to two decimals), but worth reopening because…_
