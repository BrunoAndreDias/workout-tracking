# Charts read a chart database, never Treino's

The Grafana dashboard on goku ("Treino — evolução") reads `~/data/treino-analytics.sqlite`, a chart database that `scripts/analytics-export.ts` rebuilds from the stored Exercises, Workout Plans and Workout Sessions. It never reads `treino.sqlite`. The export opens Treino's database read-only, reads each store through the storage module's `readStoredDocument`, the reader the app opens its stores with, works the rows out in the `analytics` module, writes a new file beside the target and renames it into place. A user timer runs it every 5 minutes, and it does nothing when every store's `rev` and the training week are the same as at the last export.

We chose a copy over pointing Grafana at Treino's database because a reader there could lock the file Treino writes to, and its stored documents are JSON that a dashboard query would have to pick apart. That would make the dashboard a second parser of the stored format, one that no test covers. The export reuses the parsers, the muscle counting of the plan screen, the training weeks and the Epley estimate, so a change to the stored format breaks a test, not a chart.

## Considered options

- Grafana reads `treino.sqlite` directly, with `json_extract` in each query. No job to run, but every query depends on the stored format and could hold a lock while Treino writes.
- A `/metrics` endpoint in Treino for Prometheus. It changes the server and fits counters, not one row per set.

## Consequences

- The chart database holds nothing that is not in Treino's database, so it has no backup: delete it and the next run builds it again.
- The charts are up to 5 minutes behind the app.
- A stored document the parsers refuse stops the export with an error, and the charts keep the last good copy. Plans older than version 5 are the exception: Treino no longer converts them and starts with no plan, and the shared reader reads them as no plan for the export too. Empty stored text reads as an absent store in both.
- A new chart column bumps `CHART_FORMAT` in the export, so the next run rebuilds even when no store changed.
- The dashboard copies no rule of the app. The export writes what a query would otherwise repeat, such as the Role order (`role_order`) and the Exercise picker (`exercise_picks`), so a change in the app changes the chart database, not a query no test reads.
