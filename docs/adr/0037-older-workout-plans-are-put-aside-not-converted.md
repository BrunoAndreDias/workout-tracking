# Older Workout Plans are put aside, not converted

Version 5 of the Workout Plans store saves one Exercise Run per Exercise in each Training Block, where version 4 saved a length and a start date on each Planned Exercise. Every other store reads an older version forward, keeping the old text under `:migrated:` first. The plans store does not do that for this change. A plans document of version 4 or older is refused like any document the app cannot read: its text is kept under `:unreadable:`, the app starts with no plan, and the document stays in place until the user saves a plan (ADR-0006). A Backup whose plans are of an older version is rejected as invalid.

Nobody uses the app yet, and its owner starts from an empty database, so there are no plans to keep. Converting would mean merging the lengths an Exercise had on different days into one run and guessing its start, and a half-converted plan could bring back the disagreement between days that version 5 removes. The change removes the parsers for versions 1 to 4, and the legacy rule that a Planned Exercise from before runs counts from the week it was first done.

## Considered options

- Convert version 4 plans, taking an Exercise's longest length and its earliest start. That keeps code for data nobody has, and the result can differ from what any day showed.

## Consequences

The next change to the plans store, once there are users, has to read the older version forward again, as the sessions store does.
