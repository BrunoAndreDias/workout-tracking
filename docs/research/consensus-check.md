# Consensus check: which numbers are settled and which depend on the user

Researched 2026-12-18.

For each number behind Treino's calculations, the check asked whether the evidence agrees on it or whether it depends on the lifter, their gym or their training age. The findings pointed toward load steps and RIR targets that the user sets, which is the motivation for issue #560.

Confidence labels follow the other notes: **primary** = the abstract or source itself was read, **secondary** = read through another page, **UNCONFIRMED** = not verified.

## Verdicts

| Number | Evidence | Verdict |
|---|---|---|
| Load step 1 kg under 25 kg, 2,5 kg above | ACSM states 2–10% of load. The kg steps depend on the gym: dumbbells and stacks jump 2–5 kg, and Alpha Progression lets users enter their available weights. The fixed steps give 10% at 10 kg and 1,7% at 150 kg. | Not consensus: depends on equipment |
| Raise after one session past the range | Double progression (Nippard) raises after one session. ACSM and the NSCA 2-for-2 rule wait for two in a row. | Split: both valid |
| RIR targets per Role | Consensus window 0–3. Beginners 1–3, intermediate and advanced 1–2. | Inside consensus, depends on training age |
| Light week: +2 RIR, two thirds of the sets | Deloads cut 30–50% of volume and add RIR. | Consensus |
| Rest 180 / 120 / 90 / 60 s | Singer et al. 2024: a small benefit above 60 s, no clear gain past about 90 s. | Inside the evidence |
| Epley 1RM | The formulas disagree, the error can reach about 10%, and accuracy drops above about 10 reps. | No consensus formula; fine for comparing a lift with itself |
| Rep ranges by Role | Similar hypertrophy from about 6 to 30 reps near failure (Schoenfeld 2017). Heavy loads favour strength. | Inside consensus |
| Pain above 5 | One rehab model (Silbernagel 2007). No validated threshold. | Not consensus, kept as a safety line |

## Notes per row

- **Load steps.** The ACSM 2–10% rule is in [progression-rate.md](./progression-rate.md) (B1). A percentage rule and a fixed kg step agree only in a middle band of loads, so no single pair of steps is "the consensus". Confidence: **primary** for the ACSM rule. **secondary** for the 2–5 kg jumps of dumbbells and stacks and for Alpha Progression's available-weights setting, which come from its glossary page.
- **When to raise.** Both triggers are valid and the sources split between them. Plotkin et al. 2022 in progression-rate.md (B3) found reps-first and load-first progression alike. Confidence: **primary** for ACSM, **secondary** for the NSCA rule (see the gaps in progression-rate.md).
- **RIR targets.** The 0–3 window and the 1–3 and 1–2 splits are Nippard's, in [rir-and-volume.md](./rir-and-volume.md). Confidence: **primary** (his blog), and no trial sets the split by training age, so the split is coaching practice.
- **Light week.** See [light-weeks-in-a-block.md](./light-weeks-in-a-block.md). The 30–50% volume cut is Nippard's, from his 2022 deload video, recorded in rir-and-volume.md (Q2). Confidence: **primary + secondary**, the label that note gives it. That deloads cut volume and add RIR is backed by the survey and Delphi study in block-length-and-progression.md (A2). Confidence: **primary**.
- **Rest.** Singer et al. 2024, "Give it a rest", a Bayesian meta-analysis of 9 studies on rest intervals and hypertrophy ([PubMed 39205815](https://pubmed.ncbi.nlm.nih.gov/39205815/)). The abstract reports a small benefit above 60 s and no appreciable difference above 90 s. Treino's 180 and 120 s rests are longer than that, so the evidence permits them and does not ask for them. Confidence: **primary**.
- **Epley.** Prediction formulas disagree with each other, and the error can reach about 10%. Accuracy drops above about 10 reps ([JSCR 2006 on 1RM prediction](https://www.unm.edu/~rrobergs/478RMStrengthPrediction.pdf)). A study in women found the equations more accurate under 10 repetitions to fatigue, before and after 12 weeks of training ([PubMed 18714230](https://pubmed.ncbi.nlm.nih.gov/18714230/)). Treino uses Epley to compare a lift with itself, where a constant formula bias cancels. Confidence: **secondary** for the 10% error and the 10-rep drop, because the PDF could not be read as text on 2026-12-18. **primary** for the women's study, whose abstract says accuracy was better under 10 repetitions.
- **Rep ranges.** Schoenfeld et al. 2017, a meta-analysis of low-load (60% 1RM or less) against high-load training to failure ([PubMed 28834797](https://pubmed.ncbi.nlm.nih.gov/28834797/)): hypertrophy was similar, and 1RM strength was greater with heavy loads. The "about 6 to 30 reps" span is the check's reading of that finding and is not a figure in the abstract. A later review, "Loading Recommendations for Muscle Strength, Hypertrophy, and Local Endurance: A Re-Examination of the Repetition Continuum" ([PMC7927075](https://pmc.ncbi.nlm.nih.gov/articles/PMC7927075/)), proposes that muscular adaptations can be obtained across a wide spectrum of loads. It is Schoenfeld, Grgic, Van Every and Plotkin 2021, Sports (Basel) 9(2):32. The issue's label "Grgic 2020" has the lead author and the year wrong. Fibre type is discussed in the full text, not in the abstract. Confidence: **primary** for the abstracts, **UNCONFIRMED** for the 6 and 30 reps as limits.
- **Pain above 5.** See [pain-and-training.md](./pain-and-training.md). Only one rehab trial (Silbernagel 2007) uses the 5 out of 10 line, in Achilles tendinopathy. Confidence: **primary** for the absence of a validated threshold.

## What depends on the user

Two rows depend on the user and not on the evidence: the load steps (equipment) and the RIR targets (training age). The raise trigger is a split where both options are valid. The other numbers sit inside what the sources agree on, except the pain line, which no source validates.
