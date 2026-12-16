# A page that opened offline lists the Stores when the server answers, and asks for a reload

The sync takes the server's copy of each Store only as the app opens, before Page Data reads the Stores. A page that opened while the server did not answer, or answered with an error, never took them. When the server came back, the retry only checked that it answered and said the page was connected. A Store another device changed meanwhile still held this browser's old copy, and the next change to it was sent on the old revision and became a conflict. `Recarregar` then dropped that change.

Now the first list that succeeds after such a start compares each Store with the server's copy, as the opening does. A Store whose text the server holds too takes the server's revision. A Store the server lacks is uploaded. A Store that is waiting to be sent is sent as before. A Store whose server copy differs and that has no change waiting is not written: the conflict line shows, and its `Recarregar` reloads the page, whose opening takes the server's copy with no conflict and no `:unsynced:` copy. A change made to that Store before the reload stays in this browser unsent, and the reload keeps it under `:unsynced:` before it takes the server's copy.

## Considered options

- Write the server's copy into localStorage when the server answers. Page Data already holds the old copy in memory and writes it back on the next change to that Store. The sync would then send it on the new revision, and the server would take it over the other device's change without a conflict.
- Write the server's copy and have Page Data read the Stores again. A change Page Data had not yet saved would be lost, and the screens could lose what they show, such as an open session, while the user works.
