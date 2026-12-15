# A reference to a missing Exercise makes its Store unreadable

A Workout Plan and a Workout Session name their Exercises by id, and the names live in the Exercises Store. Each Store is parsed on its own, so nothing checked that every id named a stored Exercise. A missing one showed as "Exercício desconhecido", a missing Material as "Material desconhecido", and a test could only spot either by comparing against that label (issue #337).

No change the app makes removes an Exercise from its Store, so a missing one is always a broken document: an Exercise lost from its Store, or a sync or edit that wrote one document and not the other. It is not a state the app shows on purpose.

The app now checks the references once, when it opens the Stores, after it has read each one. A Workout Plans or Workout Sessions document that names an Exercise the Exercises Store lacks is handled as unreadable, like any other document the app cannot read: its text is kept under `:unreadable:`, the app shows that Store empty and leaves the text in place until the user saves that Store again, and the console logs `Unknown Exercise in the stored <store>` with the id. The whole Store is refused, not only the session or plan that names the id, because a stored document is read whole or not at all. When the browser refused to read the Exercises Store itself, the app cannot tell a broken reference from a missing read, so it reports the referring Store as unread instead: no copy, and no save in that page.

A Backup is checked the same way: one whose plans or sessions name an Exercise it lacks is refused as damaged, naming that Store. The chart export (`scripts/analytics-export.ts`) stops with an error naming the Store and the id.

An export applies the same check, since it reads the Stores through the same reader as the load. A Workout Plans or Workout Sessions Store that names an Exercise the file would lack, because the Exercises Store lacks it or is itself left out, is left out of the file and named with the other Stores left out. An exported Backup therefore always imports.

Past the load, the lookups trust the check. `nameLookup` returns `undefined` for an unknown id, and `knownNames`, which the screens use, throws, so a reference broken in the app's own code reaches the crash page. `equipmentLabel` throws on an unknown Material, which the Material parser and reducer already rule out.

The check refuses and keeps the copy; it never drops or rewrites the broken reference. That keeps the change two-way: a build without the check reads the same text as before.

## Considered options

- Keep the labels and log once when one shows. The broken reference stays on screen, and the wrong target or name looks like data.
- Hide only the session or plan that names the missing Exercise. It would show part of a document the app cannot fully read, and a save would write the rest back without it, which drops data.
- Drop or rewrite the broken reference on load. That changes the stored data and is one-way.
