# Saving a Store skips text it already has

The app saves every Store as it starts, and the Workout Sessions on every set tick and keystroke. Serializing a year of history each time costs more than the change it saves, so `src/domain/stores.ts` skips the text it already has, in two places:

- **A value saved back over the text it was read from is not written.** `loadStore` remembers, per parsed value, the text it came from at the current version. `saveStore` leaves the key alone while it still holds that text, so the start-up save of an unchanged Store writes nothing.
- **Each Workout Session's text is kept.** The Workout Sessions are serialized as their sessions' texts joined, and each session's text is kept against the session object, so only the edited session is serialized again. The result is the same text `JSON.stringify({ version, sessions })` writes.

## Consequences

Both caches are keyed by object identity, so the parsed values are never changed in place. The reducer keeps every session it did not change as the same object and makes a new object for the one it changes. A session edited in place would be saved with its old text.
