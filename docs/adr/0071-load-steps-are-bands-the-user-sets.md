# Load steps are bands the user sets, replacing the fixed 1 kg and 2,5 kg

Supersedes [ADR-0003](0003-load-step.md). Definições gets a Progressão section with a table of Faixas, "A partir de X kg → +Y kg". The defaults are the two bands the code had: 0 kg → +1 kg and 25 kg → +2,5 kg. One function, `steppedLoad`, serves every raise, every drop, the held-drop warning and "Baixar carga". A load uses the band it sits in, and a load equal to a band's start uses that band, so a drop from 25 kg steps by 2,5 kg and lands on 22,5 kg, as before.

The step has to be the user's. ACSM states a load increase as 2–10% of the load (`docs/research/progression-rate.md`), and dumbbells and machine stacks jump 2–5 kg. The fixed steps are 10% at 10 kg and 1,7% at 150 kg. Under the table the panel shows live examples from the active plan, with ⚠ on a row whose increase falls outside 2–10%. The warning never blocks saving.

The table is refused when it is empty, when its first band does not start at 0 kg, when the starts do not strictly ascend, when it has more than 6 bands, or when a step is outside 0,25–20 kg or has more than 2 decimals ([ADR-0007](0007-kg-to-two-decimals.md)). The Settings module owns the write, and a stored document that breaks a rule is unreadable as a whole.

## Updates to other ADRs

- [ADR-0058](0058-bodyweight-counts-as-0-kg.md): a bodyweight Exercise's first added load is the first band's step, 1 kg by default.
- [ADR-0067](0067-pain-above-5-holds-the-load.md): "Baixar carga" brings the load down one step of the band of the current load. It is not offered when that step would reach 0 kg or less, since the load would hold anyway.

## Considered options

- **Steps per piece of Material.** Rejected for now: the user would have to describe every dumbbell rack and stack, and Material has no jump sizes. Bands answer the same problem by load, which is what the 2–10% rule is about.
- **A step as a percentage of the load.** Rejected: a gym's plates and stacks move in fixed kg, so a percentage lands between loads that exist.
- **A setting for lb.** Out of scope.

## Consequences

- With the default bands every Suggested Target is the same as before.
- The one-step-per-session cap stays fixed.
- Sessions already saved keep their target and reason ([ADR-0038](0038-the-session-keeps-the-reason-with-the-target.md)). A change of bands applies from the next session started. The start picker's preview and the started session read the same bands.
- The Settings Store holds the bands, so they sync and are in Backups ([ADR-0070](0070-automatic-rest-can-be-switched-off.md)).
