# Coding standards

What a reviewer checks in a diff, beyond what `npm run check` already enforces. Each item is a judgement call that no test or lint can make.

## Stored user data

Code that replaces stored user data (load fallbacks, sync, import, migration) keeps the old copy first with `preserveCopy` (`src/domain/persistence.ts`), and a test covers the order in which browsers or devices start. A new key in a stored document bumps its version, so code that predates the key refuses the document instead of saving it back without the key ([ADR-0006](docs/adr/0006-a-new-stored-key-bumps-the-version.md)).

## Function signatures

Scrutinise every optional parameter. A caller that leaves one out gets the default without deciding to, which makes them a big source of bugs. Prefer correctness over backwards compatibility. Make the parameter required and update the callers.

## Types

### Every `any` is a leak

An `any` turns the type checker off for every value that flows through it. Write the type you mean. A known shape gets a named `interface`. An unknown one gets `unknown`, and you narrow it before use. One that varies by caller gets a generic constrained to the real thing (`DaysOf<S extends Split>`, not `<S>`).

An assertion (`as`, `<T>x`, `x!`) is a hidden `any`, so narrow instead. `as const` and `satisfies` are fine. Narrow a third-party `any` once, at the edge, and keep it out of exported signatures. A new `any` or assertion needs a reason in the PR, and a touched file should leave review with fewer than it had.

## Control flow

### A switch over a union names every member

A `switch` on a union type lists every member as its own `case`, even the ones that share a branch. A `default` that absorbs the leftover members also absorbs the member someone adds later, and that member takes the fallback branch without anyone deciding it should. Without a `default`, TypeScript flags each switch that misses the new member.

## Errors

### Throw Errors, not values

Throw an `Error` or a subclass of one. A thrown string or plain object has no stack and fails every `instanceof Error` check, so the handler that logs or maps it loses track of where it came from.

### Every promise is awaited, handled or marked void

A promise nobody awaits loses its rejection. The failure becomes an unhandled rejection instead of an error the caller sees, and the work may still be running after the caller has moved on. Await it, or `.catch` it where it is made. When fire-and-forget is the intent, write `void promise`. Don't pass an async function where a `void` callback is expected (an event listener, `forEach`), because nothing there awaits or catches what it returns.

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

Don't assert that a property is absent with `toMatchObject({ k: undefined })`. It passes when `k` is set to `undefined` and fails when `k` is left out. Use `expect(x).not.toHaveProperty('k')`.
