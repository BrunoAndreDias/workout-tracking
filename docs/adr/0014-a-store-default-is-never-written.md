# A Store's default is never written, so every write sync sees is the user's

The app saves every Store as it starts ([ADR-0011](0011-a-save-reuses-the-text-it-was-read-from.md)). In a browser that has never held a Store, that save used to write the Store's default (no Workout Plan, no Local), and sync could not tell that write from the user's. It guessed: the first write of a Store the browser did not have was the default, so it was not sent, and the server's copy replaced it without keeping it aside. When the save at start failed, for example on a full storage, the user's first real change was the first write that worked, so it was taken for the default and lost.

A save now writes nothing when the storage has no text for the Store and the value's text is the Store's default. A fresh browser holds no Store until the user changes one, and sync sends every write it sees. A save of the default over a stored document, as when the user removes the last Workout Plan, still writes it.

A browser that an older build left with a default it never sent now treats that text as its own. When the server has the Store, the browser keeps its text aside as `<key>:unsynced:<time>` before taking the server's, and when the server lacks it, the browser uploads it.

## Considered options

- The app tags its default write, so sync knows it instead of guessing. The default would still sit in every fresh browser, and every caller that writes a Store would have to choose the right call.
- Keep the guess, and record it with a test for a failed save at start. The user's first change would still be lost in that order.

## Consequences

Code that reads localStorage directly finds no key for a Store the user never changed. `loadStore` and an export already read a missing key as the default and as no Store.
