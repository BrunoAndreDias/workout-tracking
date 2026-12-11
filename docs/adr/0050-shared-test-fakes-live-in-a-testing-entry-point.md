# Shared test fakes live in a testing entry point

A module's tests may not import another module's `tests/` folder, so a fake that several modules' tests need had no place to live. It sat on an entry point beside what the app imports, as `fullStorage` and `failingStorage` did on `storage/memoryStorage.ts`, or it was copied into the other module's tests, as `recordWrites` was in `page-data/tests/saving.test.ts`.

Such a fake now lives in its module's `lib/testing/` folder and is exported through the module's `testing.ts` entry point: `storage/testing.ts` holds `fullStorage`, `failingStorage` and `recordWrites`, and `store-server/testing.ts` holds `memoryStoreServer` with its fault knobs. The dependency-cruiser rule `test-fakes-only-from-tests` refuses both from any file under `src/` that is not a test, a `tests/` folder or another testing file, so app code never runs on a fake. Like every boundary rule, it does not see `server/`, which `lint:boundaries` does not cruise. `storage/memoryStorage.ts` exports only `memoryStorage`, which the app uses when the browser has no storage.

## Considered options

- Let tests import another module's `tests/fixtures/` folder through a narrow exception. Fewer files, but it loosens the rule that tests reach a module only through its entry points.
- Keep the fakes where they were and refuse them by name from non-test code. App code could not depend on a fake, but the entry points stay wider than the app needs.
