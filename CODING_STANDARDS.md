# Coding standards

What a reviewer checks in a diff, beyond what `npm run check` already enforces. Each item is a judgement call that no test or lint can make.

## Stored user data

Code that replaces stored user data (load fallbacks, sync, import, migration) keeps the old copy first with `preserveCopy` (`src/domain/persistence.ts`), and a test covers the order in which browsers or devices start. A new key in a stored document bumps its version, so code that predates the key refuses the document instead of saving it back without the key ([ADR-0006](docs/adr/0006-a-new-stored-key-bumps-the-version.md)).

## Deep modules

Code outside a module imports it only through its entry points, and a module's tests go through those entry points too ([src/modules/README.md](src/modules/README.md)). dependency-cruiser enforces both, so a diff that weakens a rule in `.dependency-cruiser.cjs`, adds to `.dependency-cruiser-known-violations.json` or adds a module to `KNOWN_UNTESTED` needs a stated reason.
