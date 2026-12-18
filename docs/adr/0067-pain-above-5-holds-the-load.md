# Pain above 5 holds the load

Each Exercise of a Workout Session has an optional pain score, Dor, from 0 to 10. When the Exercise's latest session has a score above 5, the next Suggested Target never raises the load, bodyweight's first kilo included. The reps follow the usual rules but stop at the top of the range, and the saved reason names the pain: "Dor 6 no último treino: mantém 60 kg × 8". A score of 5 or less, or none, leaves the Suggested Target as it was.

The threshold comes from the pain-monitoring model, where patients kept loading with pain up to about 5 out of 10 that settled by the next morning, with no harm shown (`docs/research/pain-and-training.md`). No source gives a validated threshold, and sources differ on whether 5 is allowed during exercise or only after it, so 5 is a working line, not a clinical one. Coaching sources change the load, the range or the Exercise before they stop training, so pain holds the load and leaves the drop to the user.

## Which sessions count

The pain rules read the Exercise's latest sessions, on or before the date, that have a done set or a pain score, so a session stopped before any set still counts. The kg and reps still come from the last session with done sets ([ADR-0059](0059-the-load-drops-after-two-sessions-below-the-range.md)), so a session with a score and no set holds the load of the session before it.

## Consequences

- Drops still happen: after two sessions below the range, and at once when the next target lowers the reps, such as into a Light Week. The reason names the pain there too.
- The load never drops by itself because of pain. "Baixar carga" on a pain row in "Exercícios a rever" ([ADR-0068](0068-pain-reviews-an-exercise-mid-block.md)) stores a lower-load mark on the latest painful session's Exercise. The next start then brings the load down one step of the band of the current load ([ADR-0071](0071-load-steps-are-bands-the-user-sets.md): 1 kg under 25 kg and 2,5 kg from 25 kg by default), with the reps re-worked by Epley as for any drop. A bodyweight Exercise is not offered it, nor an Exercise whose one-step drop would reach 0 kg or less.
- The mark counts only while its session is the latest and its score is above 5. Lowering the score to 5 or clearing it drops the mark.
- The score and the mark are new keys on the session Exercise, so stored sessions move to version 9, and an older build refuses a version 9 document instead of saving it back without them ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)). Version 8 and older sessions read with no pain.
- A session already started keeps its saved target and reason ([ADR-0038](0038-the-session-keeps-the-reason-with-the-target.md)). A score edited later changes only sessions not yet started.

## Considered options

- Drop the load at once on pain. It takes the choice from the user, and the evidence shows no harm from loading with moderate pain.
- Read pain from the Exercise Note or the After-effects. They are free text, so no rule can read them.
- A score per set. The rules read one number per Exercise, and one tap is what fits between sets.
