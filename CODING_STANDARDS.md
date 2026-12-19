# Coding standards

What a reviewer checks in a diff, beyond what `npm run check` already enforces. Each item is a judgement call that no test or lint can make.

## Stored user data

Code that replaces stored user data (load fallbacks, sync, import, migration) keeps the old copy first with `preserveCopy` (the storage module's `storageText.ts` entry point), and a test covers the order in which browsers or devices start. A new key in a stored document bumps its version, so code that predates the key refuses the document instead of saving it back without the key ([ADR-0006](docs/adr/0006-a-new-stored-key-bumps-the-version.md)). The reader names the version each key arrived in with a constant beside its versions list (`PROGRESSION_SINCE = 3`) and gates the key only with `version >= X_SINCE` or `version < X_SINCE`. A gate with `===` or a bare literal stops reading the key at the next bump.

A button that removes something asks with `window.confirm` first when the removal drops data the user logged, and only then: a session, a plan, a block, a set done or holding a value, an Exercise or Cardio with anything logged, a Planned Exercise whose run has weeks done. The question names what is lost. An empty set, an empty Exercise, a planned item with nothing counted and a need chip go on one tap. Every removal question lives in `src/ui/removals.ts` and is asked through `confirmRemoval`: a new removal adds its question there, not an inline `window.confirm`.

A reader that normalises what it parsed needs nothing more: the load compares every Store's parsed document with its stored text and keeps a `:repaired:` copy of any that differ, so a new normalisation in a reader is never saved over the stored text without a copy.

Each stored document has one check, in the module that owns it (`workout-plan`, `workout-session`, `equipment`). The document reader runs it on what it parsed, and a change and a Backup merge run it on their result, so the app can never save a document its own reader refuses. A new rule goes into that check, not into a change or a reader alone.

A reducer returns every item it did not change as the same object. A save reuses the text an unchanged session was serialised to, so a copied session is serialised again on every keystroke.

## Function signatures

The `treino/required-params` lint refuses optional parameters. What it cannot see is an optional key in an exported shape, such as a stored document, that a function takes as its parameter: a caller that leaves it out gets the default without deciding to. Make it required and update the callers.

## Types

Oxlint refuses `any`, every assertion but `as const`, a switch over a union that does not name every member, and a promise nobody awaits, catches or marks `void`. What it cannot see: a type that varies by caller gets a generic constrained to the real thing (`DaysOf<S extends Split>`, not `<S>`), and a third-party `any` is narrowed once, at the edge, and kept out of exported signatures.

## Errors

### A `try` holds only what can fail outside the app

Put only the calls that can fail for reasons outside the app inside a `try`: a request and the reading of its body, a storage read, a `setItem`. The app's own code, such as a serialiser, a reply parser or the sync bookkeeping, runs outside it. Its throw is a bug: it reaches the crash page, or `console.error` with a status of its own, and never shows as the server being unreachable or the storage being full. A catch that takes in more tells the user something false, logs nothing and repeats the bug on every retry. ADR-0016 records the case for sync.

Around a storage call, only a `DOMException` is the storage refusing. Every such `catch` calls `refusedByStorage` from the storage module, which rethrows anything else. The crash page's own `Exportar dados` is the one catch-all: it is the way out when the app has already failed.

## Results and messages

A result the user sees is an `Outcome<T>` from `src/domain/outcome.ts`: `{ ok: true, value }` or `{ ok: false, error }`, with the error as the Portuguese text to show. An internal result with no message for the user keeps its own shape, and one with more than two cases that the code handles itself is a union keyed by `kind`. A `string | null` where `null` means success reads the wrong way round beside the `T | null` parsers, so use `Outcome` there.

A change to plans, a session or Material returns `accepted` with the new state, `unchanged`, or `refused` with the change and the rule it broke. A change to something no longer there, or with a value out of range, is refused with a rule of its own. Page Data logs each refusal once with `console.error` and keeps its state, so a browser check fails on a screen that sends one. The UI turns only a rule the user can act on into a message, such as `Esse nome já existe.`, which is not logged, and a refused rename keeps the user's draft. Test fixtures built from changes throw on a refusal.

A message the user can see is European Portuguese in the informal `tu` form ("Exporta", "Tenta outra vez"), the feedback endpoint's error bodies included. A text that appears in more than one place is one constant, such as `STORAGE_UNAVAILABLE`. Console logs are English and start with a label that says what failed, followed by the error. Each failure is logged once.

## Fields and panels

Each kind of field has one save model:

- A name field sits in a `<form>` and saves on submit, from Enter or `Guardar`. Escape or `Cancelar` drops the draft, and leaving the field saves nothing. It uses `useRenameDraft`.
- A number field saves each value that parses as the user types, so the counts beside it follow at once. Escape puts back the value it had on focus, and an Escape with nothing to put back reaches the panel around it, so a second Escape closes the panel. It uses `useDraftText`. A number field in a panel can sit between a `Stepper`'s − and + buttons, which dispatch the same change as typing.
- A field that adds or picks something sits in a `<form>` and acts on submit, which Enter and the iPhone's Go key both send. No field reads Enter itself.
- A note saves on every keystroke, with no draft and no Escape, so dictated text is never lost.

A panel is a `Panel`, a native `<dialog>` opened with `showModal()`, which traps focus and returns it to the opener. Don't patch focus by hand. A panel over a panel nests inside it.

## Configuration

Read every environment variable at the start of a run, not at the moment of use. A variable read in a rarely-run branch turns a missing value into a failure that shows up only when that branch first runs. Resolve config once at the edge, in each entry point, through one resolver such as `serverConfig` in `server/env.ts`, so a missing variable stops the process before any work starts. Code past the edge takes the resolved values, never `process.env`, as `dbPath` takes `{ test, db }`. An empty variable is unset (`withoutEmpty` in `server/env.ts`), and a set value that is invalid stops the process too.

## Filters stay in sync with the data

When a new field changes what a thing is (its kind, status or state), every filter, count and badge that shows that concept takes the new field into account in the same change. When they drift from the data's shape, they show wrong results and nothing fails.

## Interface design

### Deep modules

Prefer deep modules, with a small interface and a deep implementation behind it. Avoid shallow modules, whose many methods pass straight through to thin code. When designing, ask: can I reduce the number of methods, simplify the parameters, hide more complexity inside?

dependency-cruiser enforces the module boundaries, so a diff that weakens a rule in `.dependency-cruiser.cjs`, adds to `.dependency-cruiser-known-violations.json` or adds a module to `KNOWN_UNTESTED` needs a stated reason.

### Design for testability

1. **Accept dependencies, don't create them.** Pass external dependencies in instead of constructing them inside.
2. **Return results, don't produce side effects.** A function that returns a value is easier to test than one that mutates state.
3. **Small surface area.** Fewer methods need fewer tests, and fewer parameters need less test setup.

A test that needs to change a function's behaviour gets it through a dependency passed in, never through a test-only property or parameter on the real interface.

## Testing

Tests verify behaviour through public interfaces, not implementation details. Code can change entirely; a test breaks only when behaviour changed.

Mock only at system boundaries: external APIs, time and randomness, and the file system or a database when a real one isn't practical. Never mock your own modules or internal collaborators. When something is hard to test without that, redesign the interface.

Every test must be able to fail for a plausible bug a user or caller would see. If you can't name the bug, don't write the test.

Never delete a test to make a check pass, and never widen a public interface to suit a test. If a test can't reach something through the public interface, that code is either dead or missing a real seam.

A check names the current version of a stored document through its constant (`WORKOUT_SESSIONS_SCHEMA_VERSION`, `WORKOUT_PLANS_SCHEMA_VERSION`, `EXERCISES_SCHEMA_VERSION`, `EQUIPMENT_SCHEMA_VERSION`; e2e scripts import them from `e2e/_driver.mjs`). A literal version is for an old one on purpose, named where it is not obvious (`const V4_PLANS = 4`). A literal for the current version turns into a migration test at the next bump and still passes, so the current-version path loses its coverage unnoticed.
