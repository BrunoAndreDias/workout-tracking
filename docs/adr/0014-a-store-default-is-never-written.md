# A Store is written only after the user changes it, so every write sync sees is the user's

The app used to save every Store as it started. In a browser that had never held a Store, that save wrote the Store's default (no Workout Plan, no Local), and sync could not tell that write from the user's. It guessed: the first write of a Store the browser did not have was the default, so it was not sent, and the server's copy replaced it without keeping it aside. When the save at start failed, for example on a full storage, the user's first real change was the first write that worked, so it was taken for the default and lost. A later fix made the save skip a default over no text or over a document the app refused to read, which also skipped a real value that happened to equal the default.

The app now saves a Store only once the user has changed it: each save waits until the Store's value is no longer the object read as the app opened. As it opens it writes only the Stores it read from an older version, at the current version, keeping the old text aside first. A fresh browser holds no Store until the user changes one, a document the app refused to read stays in place until then, and sync sends every write it sees. A change back to the default, as when the user removes the last Workout Plan, still writes it.

Data from before the server does not need a save to reach it. Sync uploads a Store the server lacks from the browser's own text as the app opens, before the app reads it.

A browser that an older build left with a default it never sent treats that text as its own. When the server has the Store, the browser keeps its text aside as `<key>:unsynced:<time>` before taking the server's, and when the server lacks it, the browser uploads it.

## Considered options

- The app tags its default write, so sync knows it instead of guessing. The default would still sit in every fresh browser, and every caller that writes a Store would have to choose the right call.
- Keep the save at start, but skip a value the load marked as a default by identity. Smaller, but the save at start stays, and every Store is written to storage as the app opens only to be skipped.
- Keep the guess, and record it with a test for a failed save at start. The user's first change would still be lost in that order.

## Consequences

Code that reads localStorage directly finds no key for a Store the user never changed. Loading a Store and an export already read a missing key as the default and as no Store. A document of an older version is still rewritten as the app opens, so an older build that shares the storage meets the current version at once, as before.
