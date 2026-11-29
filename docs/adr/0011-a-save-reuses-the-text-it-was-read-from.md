# A save reuses the text a store was read from, and a session keeps its own text

The app saves every store as it starts, and the Workout Sessions on every set tick and keystroke. Serializing a year of history each time is what makes those saves slow, so a save avoids it in two ways.

A value read from a document of the current version remembers that text. Saving the same value again, while storage still holds that text, writes nothing. A value read from an older version does not remember it, so the first save writes it at the current version.

The Workout Sessions store builds its text from each session's own JSON, kept per session object. The reducer returns every session it did not change as the same object, so only the edited session is serialized again. The text is the same as the default `JSON.stringify({ version, ...toDoc(value) })`, so a Backup, the server and an older build read it alike.

## Consequences

A reducer that copies a session it did not change still saves correctly, but serializes that session again on every save. A store that adds its own `serialize` has to keep its output identical to the default.
