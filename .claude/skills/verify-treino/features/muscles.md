# Muscle volume

The `Plano de treino` tab shows which muscle groups a Workout Plan trains: an aside beside each day's planned list with the sets per group that day, and below the day's card a body heat map and a ranked list of the sets per group in a week, with notes on where to look. Both follow every edit to the plan at once.

## Sub-features

- `workout-muscles` shows the muscle groups. Beside the day's planned list (the card is `.workout-day.day-trains`, the list in `.day-planned`), the aside `Músculos de <day>` (`.day-muscle-sets`, heading `.day-muscles-title` `Músculos neste dia`) has one `.day-muscle` per trained group in the picker's filter order: `.muscle-name`, `.muscle-sets` `<n> séries` and a `.track.muscle-track` bar as wide as its sets over the day's most (Upper: Peito 3, Costas 6, Ombros 6, Bíceps 3, Tríceps 3, Abdominais 3; Lower: Quadríceps 9, Posteriores 6, Abdominais 3, Glúteos 3, Gémeos 3; Full body: Peito 3, Costas 6, Ombros 3, Quadríceps 3, Posteriores 3, Bíceps 3, Tríceps 3, Glúteos 3, Gémeos 3). The user's own Exercises are left out of it, and it is absent, the list full width, when no catalog Exercise is in the day. At ≤640px it sits above the list as a wrapped line with no bars. Below the day's card, the region `Músculos por semana` (`.block-muscles`, heading `.blocks-title`) puts a body heat map (`.volume-body`: two `.volume-figure`s, `Frente` and `Costas`) beside a ranked list. Each figure region of a muscle group (`.volume-region`, `data-group=<muscle>`, both halves drawn) is as dark as its sets over the block's most (`--volume`, 22% to 100%); an untrained group is `data-untrained`, a dashed amber outline. The list `Grupos musculares, do que tem mais séries ao que tem menos` has one `.volume-row` button per trained group, most sets first and equal ones in the picker's order: `.muscle-name`, a `.volume-track` bar with a dashed 10–20 band, `.volume-sets` `<n> séries` (`1 série`) and a `.volume-zone` tag (`abaixo` under 10, `na zona` 10–20, `acima` over 20); every row tied for the most is `data-top`. Untrained groups follow in the dashed list `Grupos sem séries`, `sem séries` with no tag. A tap on a row or a body region picks its group in both (`aria-pressed`, `data-selected`; the rest dim), and the row opens `.volume-detail` `<n>% das séries da semana · <days>` (`Nenhum exercício do plano trabalha este grupo.` when untrained); the same tap, or the card's own padding, clears it. `.volume-notes` (`Onde podes olhar`) lists, for information only: `Sem séries no plano: <groups>.`, `Abaixo de 10 séries por semana: <group> (<n>), ….`, `Acima de 20 séries por semana: ….` and `<group> tem <r>× as séries de <group>.` for chest/back, quads/hamstrings or biceps/triceps 1.5 times apart (`Nada a assinalar.` when none), then `Para referência: 10–20 séries por semana é um intervalo comum para crescer. Não é uma regra.` A set counts in full for each primary muscle of its catalog Exercise, each day once a week. The user's own Exercises read `Sem grupo muscular: Supino (4 séries)`; a muted line closes with `Séries planeadas por semana, contando cada dia uma vez.` It follows `Séries de <exercise>`, swaps, adds and removals at once. The 3-day template gives Costas 12, Quadríceps 12, Ombros 9, Posteriores 9, Peito 6, Bíceps 6, Tríceps 6, Abdominais 6, Glúteos 6, Gémeos 6, and Antebraços untrained. `e2e/muscle-volume.mjs` drives `Músculos por semana`; `e2e/workout-plan.mjs` checks `Músculos de Upper` and `Sem grupo muscular: Supino (3 séries)`. `e2e/workout-plan.mjs` also checks that both follow a `Séries` edit (bench press to 5: Peito `8 séries` a week, `Peito 5 séries` on Upper). Neither checks the Full body aside, the wrapped line at ≤640px, or the counts after a swap, add or removal.

## How to get to it (user POV)

- `Treino` → `Plano de treino`, on a plan with at least one catalog Exercise: the aside sits beside the selected day, `Músculos por semana` under the day's card.

## Driving it with session.mjs

Preconditions:

- Fresh context. Build the plan through the UI with `createWorkoutPlan(page, { name, days })` and `workoutDay(page, name)` from `e2e/_driver.mjs`, as in [Workouts](./workouts.md).

- **Day aside.** On a 3-day plan, select `Upper`: `Músculos de Upper` lists Peito 3, Costas 6, Ombros 6, Bíceps 3, Tríceps 3, Abdominais 3.
- **Week.** The 3-day template's `Grupos musculares, do que tem mais séries ao que tem menos` starts with Costas 12 and Quadríceps 12, and `Grupos sem séries` holds Antebraços. A tap on a row selects its group in the list and the body (`aria-pressed`, `data-selected`).
- **Follows edits.** Set `Séries de Flat Barbell Bench Press` to 5: Peito reads `8 séries` a week and `Peito 5 séries` on Upper.

## Gotchas

- The user's own Exercises have no muscle group and never count; they show only in `Sem grupo muscular: …`.
- A day counts once a week whatever the block's length.
- Never drive port 5180.
