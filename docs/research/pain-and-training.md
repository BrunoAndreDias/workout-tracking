# Training with pain: what the evidence says

Researched 2026-12-17, for the pain score of issue #502 ([ADR-0066](../adr/0066-pain-above-5-holds-the-load.md), [ADR-0067](../adr/0067-pain-reviews-an-exercise-mid-block.md)).

## Bottom line

No source gives a validated pain threshold for training. The pain-monitoring model allows loading with pain up to about 5 out of 10, so Treino holds the load above 5 and asks the user to stop that Exercise for the day. Coaching sources change the load, the range or the Exercise before they stop training, so Treino offers a lower load or a swap and never drops the load by itself.

## Sources

- **Smith et al. 2017, British Journal of Sports Medicine** ([PMC5739826](https://pmc.ncbi.nlm.nih.gov/articles/PMC5739826)). A systematic review of exercise into pain against pain-free exercise for chronic musculoskeletal pain. Exercising into pain gave a small benefit in the short term and no difference in the long term.
- **Silbernagel et al. 2007, American Journal of Sports Medicine** ([ResearchGate](https://www.researchgate.net/publication/6497499_Continued_Sports_Activity_Using_a_Pain-Monitoring_Model_During_Rehabilitation_in_Patients_With_Achilles_Tendinopathy_A_Randomized_Controlled_Study)). A randomised trial in Achilles tendinopathy. Patients kept up their sport and their exercises with pain up to 5 on a 0 to 10 scale, provided it settled by the next morning, and did no worse than those who rested. Sources that cite the model differ on whether 5 is allowed during exercise or only after it.
- **NSCA, "Rethinking heavy barbell training"** ([nsca.com](https://www.nsca.com/education/articles/ptq/rethinking-heavy-barbell-training-injury-risk-vs.-necessity-in-non-powerlifting-populations/)). Changes the load, the range of motion or the exercise before it removes training.
- **E3 Rehab, "How to train around pain or injuries"** ([e3rehab.com](https://e3rehab.com/blog/how-to-train-around-pain-or-injuries/)). Adjusts load, range, tempo or the exercise to a level of pain that is tolerable and settles, and stops only when that fails.

## What Treino takes from them

- 5 out of 10 is the line, from the pain-monitoring model. It is a working line, not a clinical one.
- One painful session holds the load. Two in a row ask the user to choose between a lower load and another Exercise.
- The next-morning part of the model is left out: After-effects stay free text, and no rule reads them.
