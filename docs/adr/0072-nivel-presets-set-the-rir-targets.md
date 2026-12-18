# Nível presets set the RIR Target of each Role, and the Store holds the numbers

Supersedes the fixed values of [ADR-0001](0001-rir-targets-per-role.md) and [ADR-0060](0060-isolamento-aims-at-rir-0-to-3.md). Sources agree on 0–3 RIR, with 1–3 for beginners and 1–2 for intermediate and advanced lifters (`docs/research/rir-and-volume.md`), so the right target depends on training age. Definições gets a Nível choice in Progressão:

| Nível | Principal | Secundário | Isolamento | Abs |
|---|---|---|---|---|
| Iniciante | 2–3 | 2–3 | 0–3 | 1–3 |
| Intermédio (default) | 2 | 2 | 0–3 | 1–3 |
| Avançado | 1–2 | 1–2 | 0–2 | 1–3 |
| Personalizado | min and max for each Role, 0 to 3, min no higher than max | | | |

Intermédio is the old fixed table, so the defaults change nothing. Personalizado starts from the last level shown. The cap of 3 keeps a Light Week's target, 2 higher, inside the RIR dial's 0–5.

The Store holds the numbers, not the level's name. The panel shows the level whose numbers match, else Personalizado. Presets can then change later without a migration, and a document never names a level the code no longer has.

## Updates to other ADRs

- [ADR-0002](0002-suggested-target-follows-the-rir-table.md): a session that kept no target is read against the fixed Intermédio value of its Role, never a light one, whatever the Nível is now. A new Nível then shows "Novo alvo" on the next suggestion, and the reps shift by the change in the lower end of the target ([ADR-0059](0059-the-load-drops-after-two-sessions-below-the-range.md)).

## Considered options

- **Reading a session that kept no target against the current Nível.** Rejected: a Nível change would rewrite the stall score of weeks already judged ([ADR-0066](0066-an-exercise-comes-up-for-review-when-it-stalls.md)), and the per-Role stall cache would go stale.
- **Storing the level's name.** Rejected, as above.
- **A free range of 0 to 5.** Rejected: a Light Week adds 2, which would leave the dial.

## Consequences

- An Exercise's first session saves no target, so sessions with none keep being created. They are read at the fixed value, and the card shows the current Nível's target for them.
- Saved sessions keep their target. A new Nível applies from the next session started.
- The pain limit (above 5) and the stall window (4 Scored Weeks) stay fixed. The stored session check depends on the pain limit, and the evidence on the stall window is unsettled (`docs/research/stall-window.md`).
