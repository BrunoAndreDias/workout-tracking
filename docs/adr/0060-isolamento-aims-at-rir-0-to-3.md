# Isolamento aims at RIR 0–3

Supersedes the Isolamento part of [ADR-0001](0001-rir-targets-per-role.md). Its values are the Intermédio Nível of [ADR-0072](0072-nivel-presets-set-the-rir-targets.md), the default. Isolamento's RIR Target is now 0–3, so its last set may go to failure; Principal and Secundário stay at 2 and Abs at 1–3. Robinson et al. 2024 found that growth improves as sets end closer to failure while strength does not, and failure costs little on machines and cables: Jeff Nippard takes the last set of most isolation exercises to failure (`docs/research/rir-and-volume.md`).

## Consequences

- A set at RIR 0 on an Isolamento target is on target, so the Suggested Target adds one rep instead of taking one off with "Chegou à falha".
- The Suggested Target aims at the lower end of the target, so after a load step it re-estimates the reps with Epley at RIR 0, and a set with no RIR logged counts as RIR 0.
- A light block aims Isolamento at 2–5.
- A session keeps the target it aimed at, so one that aimed at 1–3 is read against 1–3. The next one says "Novo alvo: RIR 0–3" and gets one more rep for the lower end. Workout Plans keep only the Role, so nothing stored changes.
