# Coding standards

What a reviewer checks in a diff, beyond what `npm run check` already enforces. Each item is a judgement call that no test or lint can make.

## Stored user data

Code that replaces stored user data (load fallbacks, sync, import, migration) keeps the old copy first with `preserveCopy` (the storage module's `storageText.ts` entry point), and a test covers the order in which browsers or devices start. A new key in a stored document bumps its version, so code that predates the key refuses the document instead of saving it back without the key ([ADR-0006](docs/adr/0006-a-new-stored-key-bumps-the-version.md)).

A button that removes something asks with `window.confirm` first when the removal drops data the user logged, and only then: a session, a plan, a block, a set done or holding a value, an Exercise or Cardio with anything logged, a Planned Exercise whose run has weeks done. The question names what is lost. An empty set, an empty Exercise, a planned item with nothing counted and a need chip go on one tap. The rule for the session and plan rows lives once, in `src/ui/removals.ts`: a new removal of logged data adds its question there.

## Function signatures

Scrutinise every optional parameter. A caller that leaves one out gets the default without deciding to, which makes them a big source of bugs. Prefer correctness over backwards compatibility. Make the parameter required and update the callers. The `treino/required-params` lint refuses a `?` or a default on a parameter, a destructured option or a file's own options type, so what is left to judge is an optional key in an exported shape, such as a stored document, that a function takes as its parameter.

## Types

### Every `any` is a leak

An `any` turns the type checker off for every value that flows through it. Write the type you mean. A known shape gets a named `interface`. An unknown one gets `unknown`, and you narrow it before use. One that varies by caller gets a generic constrained to the real thing (`DaysOf<S extends Split>`, not `<S>`).

An assertion (`as`, `<T>x`, `x!`) is a hidden `any`, so narrow instead. Oxlint refuses every assertion but `as const`. `satisfies` is fine. Narrow a third-party `any` once, at the edge, and keep it out of exported signatures. A new `any` needs a reason in the PR, and a touched file should leave review with fewer than it had.

## Control flow

### A switch over a union names every member

A `switch` on a union type lists every member as its own `case`, even the ones that share a branch. A `default` that absorbs the leftover members also absorbs the member someone adds later, and that member takes the fallback branch without anyone deciding it should. Without a `default`, TypeScript flags each switch that misses the new member.

## Errors

### Throw Errors, not values

Throw an `Error` or a subclass of one. A thrown string or plain object has no stack and fails every `instanceof Error` check, so the handler that logs or maps it loses track of where it came from.

### Every promise is awaited, handled or marked void

A promise nobody awaits loses its rejection. The failure becomes an unhandled rejection instead of an error the caller sees, and the work may still be running after the caller has moved on. Await it, or `.catch` it where it is made. When fire-and-forget is the intent, write `void promise`. Don't pass an async function where a `void` callback is expected (an event listener, `forEach`), because nothing there awaits or catches what it returns.

### A `try` holds only what can fail outside the app

Put only the calls that can fail for reasons outside the app inside a `try`: a request and the reading of its body, a storage read, a `setItem`. The app's own code, such as a serialiser, a reply parser or the sync bookkeeping, runs outside it. Its throw is a bug: it reaches the crash page, or `console.error` with a status of its own, and never shows as the server being unreachable or the storage being full. A catch that takes in more tells the user something false, logs nothing and repeats the bug on every retry. ADR-0016 records the case for sync.

### Every server request goes through requestJson

Every request the browser makes to the server goes through `requestJson` (`src/requestJson.ts`), with a timeout and a check function for the body. It keeps the status and checked body of every reply, so a caller can show the server's error, and it tells a request that never arrived (`unreachable`) from one that ran past its timeout (`timeout`), after which the server may have done the work anyway. A bare `fetch` has no timeout, so a server that hangs leaves the screen waiting forever.

## Results and messages

A result the user sees is an `Outcome<T>` from `src/domain/outcome.ts`: `{ ok: true, value }` or `{ ok: false, error }`, with the error as the Portuguese text to show. An internal result with no message for the user keeps its own shape, and one with more than two cases that the code handles itself is a union keyed by `kind`. A `string | null` where `null` means success reads the wrong way round beside the `T | null` parsers, so use `Outcome` there.

A message the user can see is European Portuguese in the informal `tu` form ("Exporta", "Tenta outra vez"), the feedback endpoint's error bodies included. A text that appears in more than one place is one constant, such as `STORAGE_UNAVAILABLE`. Console logs are English and start with a label that says what failed, followed by the error. Each failure is logged once.

## Configuration

Read every environment variable at the start of a run, not at the moment of use. A variable read in a rarely-run branch turns a missing value into a failure that shows up only when that branch first runs. Resolve config at the edge (the server's entry point, or a function that takes `env` as a parameter, as `dbPath` does), so a missing variable stops the process before any work starts.

## Filters stay in sync with the data

When a new field changes what a thing is (its kind, status or state), every filter, count and badge that shows that concept takes the new field into account in the same change. When they drift from the data's shape, they show wrong results and nothing fails.

## Interface design

### Deep modules

Prefer deep modules, with a small interface and a deep implementation behind it. Avoid shallow modules, whose many methods pass straight through to thin code. When designing, ask: can I reduce the number of methods, simplify the parameters, hide more complexity inside?

Code outside a module imports it only through its entry points, and a module's tests go through those entry points too ([src/modules/README.md](src/modules/README.md)). dependency-cruiser enforces both, so a diff that weakens a rule in `.dependency-cruiser.cjs`, adds to `.dependency-cruiser-known-violations.json` or adds a module to `KNOWN_UNTESTED` needs a stated reason.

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

Don't assert that a property is absent with `toMatchObject({ k: undefined })`. It passes when `k` is set to `undefined` and fails when `k` is left out. Use `expect(x).not.toHaveProperty('k')`.
