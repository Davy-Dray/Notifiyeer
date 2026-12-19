# Review, feat/tooling, 2026-12-19

**Reviewed by**: Gemini Pro (note: author and reviewer share the Gemini family because no other provider is available in this tool)
**Scope**: 28 files, feat/tooling vs main
**Verdict**: Changes requested

## Summary
This branch sets up Biome, Husky, lint staged, GitHub Actions CI, and Vitest, then lands the core eight table Prisma 6 schema, initial PostgreSQL migration, idempotent seed script, browser safe Zod v3 contracts in `@notifyeer/shared`, and tests for the data model. The database schema, SQL migration, foreign key rules, indexes, and browser boundary are rock solid and match spec `0002-data-model` closely. You have three major gaps to close before merge: `QuietHoursDtoSchema` omits the `startTime !== endTime` invariant, the seed test mutates whatever `DATABASE_URL` is configured with a forced `NODE_ENV=development` override and risks 5 second timeouts, and CI does not run any Vitest suite because unit and live PostgreSQL tests are mixed under one command.

## Major

### 🟠 QuietHoursDtoSchema omits the startTime and endTime equality check, `packages/shared/src/index.ts:82`
**Problem**: `QuietHoursDtoSchema` validates `startTime` and `endTime` individually with `QuietHoursTimeSchema`, yet it does not reject records where `startTime === endTime`.
**Why it matters**: Spec `0002-data-model` deliberately skips hand edited SQL `CHECK` constraints and relies on Zod in `@notifyeer/shared` to enforce `start_time !== end_time`. Right now a payload like `22:00` to `22:00` passes validation, which leaves Slice 5 quiet hours evaluation ambiguous between an empty window and a full day hold.
**Suggested fix**: Add a `.refine` check on `QuietHoursDtoSchema` requiring `startTime !== endTime` (targeting `endTime` in the error path), and add a matching negative test in `packages/shared/src/index.test.ts`.

### 🟠 Seed test forces development mode against the live DATABASE_URL and risks timeouts, `packages/db/prisma/seed.test.ts:26`
**Problem**: The idempotency test spawns `pnpm --filter @notifyeer/db seed` twice sequentially inside a single Vitest test block while explicitly overriding `NODE_ENV` to `"development"`. It also leaves seeded rows in the database with no isolation or dedicated test database guard.
**Why it matters**: Overriding `NODE_ENV` defeats the safety guard inside `seed.ts` if someone runs `pnpm test` with a shared or unexpected `DATABASE_URL`, overwriting existing demo users (`passwordHash`, `displayName`, `role`) and Alice's quiet hours. On top of that, two cold `pnpm` and `tsx` launches plus two bcrypt cost 10 hashes easily push past Vitest's default 5 second timeout, especially inside Docker Compose on macOS.
**Suggested fix**: Refactor the seed logic or run it with an explicit test timeout and a dedicated test database guard that refuses unexpected hosts instead of overriding `NODE_ENV`, and keep the test deterministic without mutating a shared development database unexpectedly.

### 🟠 CI skips Vitest entirely because unit and live DB tests are combined, `.github/workflows/ci.yml:32`
**Problem**: Root `package.json` (`package.json:13`) runs `vitest run` across all workspaces with no split between pure unit tests in `packages/shared` and live PostgreSQL integration tests in `packages/db`, and `.github/workflows/ci.yml` never runs Vitest at all.
**Why it matters**: Even though Vitest is now configured as the project testing gate, regressions in `@notifyeer/shared` Zod schemas or future domain unit tests can merge with green CI. Developers running `pnpm test` on a host without PostgreSQL pointing at `DATABASE_URL` also hit immediate failures in `packages/db`.
**Suggested fix**: Split unit and integration test commands (for example via Vitest projects or separate `test:unit` and `test:integration` scripts), run the unit suite in CI on every push and pull request, and consider adding a PostgreSQL 16 service container in CI so `packages/db` integration tests run there too.

## Minor

### 🟡 afterAll skips prisma.$disconnect if cleanup throws, `packages/db/src/index.test.ts:17`
**Problem**: `await prisma.$disconnect()` runs at the end of `afterAll` without a `finally` block.
**Why it matters**: If any `deleteMany` call fails, the Prisma connection pool stays open and can cause the test process to hang instead of exiting cleanly after reporting the error.
**Suggested fix**: Wrap the cleanup steps in `try`/`finally` so `prisma.$disconnect()` always runs.

### 🟡 Schema and index tests only assert names, not definitions or cascade rules, `packages/db/src/index.test.ts:44`
**Problem**: The live PostgreSQL checks confirm table names, enum names, and index names exist, plus `ON DELETE RESTRICT` on `notifications.subject_id`. They do not verify enum label values, column types (`UUID`, `TIMESTAMPTZ(6)`), composite index column order or `DESC` sort direction, `ON DELETE SET NULL` on `notifications.created_by_user_id`, or `ON DELETE CASCADE` on child tables.
**Why it matters**: A future migration could alter column order, drop `DESC`, rename or drop an enum value, or change a delete rule while keeping the same table or index name and still pass these tests.
**Suggested fix**: Query `pg_enum`, `information_schema.columns`, `pg_indexes.indexdef`, and `pg_constraint.confdeltype` for the core invariants, and consider asserting `P2002` error metadata targets the expected field or tuple.

### 🟡 Seed test misses subscriptions, roles, addresses, password verification, and quiet hours scope, `packages/db/prisma/seed.test.ts:41`
**Problem**: After running the seed twice, the test checks user count, preference counts and enabled flags, Alice's quiet hours, and subject count. It never queries `prisma.subscription`, never checks `user.role`, never asserts `address === null` on the 9 preferences, never confirms `admin` and `bob` have no quiet hours row, and never verifies `SEED_DEFAULT_PASSWORD` or the bcrypt hash.
**Why it matters**: Broken subscription pairs, swapped roles, accidental quiet hours rows for other users, or a broken password hash path would slip right past AC-4 coverage.
**Suggested fix**: Assert all 3 seeded subscriptions, user roles, `address: null`, `null` quiet hours for admin and Bob, total row counts after the second run, and bcrypt verification including `SEED_DEFAULT_PASSWORD`.

### 🟡 IanaTimezoneSchema accepts fixed offsets and lowercase names in Node 22, `packages/shared/src/index.ts:43`
**Problem**: Verified in Node 22, `new Intl.DateTimeFormat("en-US", { timeZone: value })` accepts fixed offsets such as `"+05:00"` and `"-03:30"` as well as lowercase `"america/new_york"`.
**Why it matters**: This matches the literal rule in spec `0002-data-model`, yet if Slice 5 expects canonical IANA zone IDs for DST calculations or display, non canonical values could cause subtle inconsistencies.
**Suggested fix**: Decide before Slice 5 whether fixed offsets and lowercase names are intentionally allowed; if canonical IANA names are required, validate against `Intl.supportedValuesOf("timeZone")` (plus `"UTC"` or `"Etc/UTC"`).

### 🟡 Several DTO string fields omit matching database column length bounds, `packages/shared/src/index.ts:63`
**Problem**: `SubjectDtoSchema.slug` and `QuietHoursDtoSchema.timezone` enforce `.max()` matching PostgreSQL column lengths, while `UserDtoSchema.email` (`VARCHAR(255)`), `UserDtoSchema.displayName` (`VARCHAR(120)`), `SubjectDtoSchema.name` (`VARCHAR(120)`), and `NotificationDtoSchema.title` (`VARCHAR(200)`) omit `.max()`. Note also that `metadata` and `providerResponse` use `z.record(z.unknown()).nullable()` per spec `0002-data-model`, which will reject valid PostgreSQL `JSONB` arrays or primitives if a writer ever stores them.
**Why it matters**: Callers reusing these DTO schemas cannot rely on consistent length checks across entities, and future slices need to remember to store JSON objects (not arrays) in `metadata` and `provider_response`.
**Suggested fix**: Add matching `.max()` bounds on those string fields (keeping request validation schemas explicit in Slices 1 through 7) and document the JSON object restriction for writers.

### 🟡 Several new DTO schemas only cover happy paths in unit tests, `packages/shared/src/index.test.ts:184`
**Problem**: `ChannelPreferenceDtoSchema`, `SubjectDtoSchema`, `SubscriptionDtoSchema`, and `NotificationDtoSchema` have no invalid input cases in the test suite. `QuietHoursDtoSchema` skips an invalid timezone inside the DTO, and `DeliveryDtoSchema` skips non integer `attemptCount` and populated nullable timestamp fields.
**Why it matters**: Accidental loosening of a field validator inside one of these DTO schemas would go unnoticed.
**Suggested fix**: Add compact negative and boundary checks for each DTO schema, including `startTime === endTime` once that refinement lands.

## Nits
- ⚪ `packages/db/package.json:26`, `@types/bcryptjs` (`^2.4.6`) is redundant and lags behind `bcryptjs` `3.0.3`, which already ships its own ESM and UMD TypeScript declarations.
- ⚪ `packages/db/prisma/schema.prisma:133`, `notifications.created_by_user_id` uses `ON DELETE SET NULL` with no index, so deleting a user will scan `notifications`; fine at learning scale, worth remembering later.
- ⚪ `packages/db/prisma/seed.ts:69`, `userChannelPreference.upsert` uses `update: {}` while `user.upsert` (`:41`) and `userQuietHours.upsert` (`:141`) overwrite local edits on rerun; also `seed.ts:15` uses `||`, letting whitespace only `SEED_DEFAULT_PASSWORD` pass through.
- ⚪ `packages/db/prisma/seed.ts:16`, all three seeded accounts share the exact same bcrypt salt and hash; fine for local development fixtures, though per user hashing costs very little if you prefer distinct hashes.
- ⚪ `packages/db/package.json:19`, adding `"prisma": { "seed": "tsx prisma/seed.ts" }` lets standard `prisma db seed` work alongside `pnpm --filter @notifyeer/db seed`.
- ⚪ `packages/db/src/index.test.ts:100`, packing all 7 unique constraints, `TEXT` length checks, and `ON DELETE RESTRICT` into one 195 line test stops at the first failure and hides later constraint results.
- ⚪ `docs/scope/scope.md:57`, the review checkbox still says skipped from `/sync`, and `AGENTS.md:27` describes CI without mentioning Vitest; update both when you reconcile after addressing this review.

## Strengths
- `packages/db/prisma/schema.prisma` and `20261219082330_init_core_data_model/migration.sql` match spec `0002-data-model` down to every enum, table, `UUID` key, `TIMESTAMPTZ(6)` column, `TEXT` address column, unique constraint, foreign key delete rule, and composite index.
- `packages/shared/src/index.ts` stays 100% browser safe with zero imports from `@notifyeer/db`, `@prisma/client`, or Node builtins, and `UserDtoSchema` cleanly omits and strips `passwordHash`.
- `packages/db/prisma/seed.ts` guards against `NODE_ENV === "production"` before creating `PrismaClient`, disconnects in a `finally` block, and sets `process.exitCode = 1` instead of calling `process.exit(1)`.
- `biome.json` enforces `noExplicitAny` and `noDefaultExport` (with a tight override only for `vite.config.ts`), and both `pnpm lint` and `pnpm typecheck` pass cleanly across the workspace.
- `packages/db/src/index.test.ts` thoughtfully verifies long push tokens (611 characters) on both `user_channel_preferences.address` and `deliveries.recipient_address` against real PostgreSQL.

## Test coverage
Vitest is configured and tests exist beside the source for both `packages/shared` and `packages/db`. Pure enum, format validator, and happy path DTO parsing in `packages/shared/src/index.test.ts` are well organized, and `packages/db/src/index.test.ts` exercises all 7 unique constraints and `ON DELETE RESTRICT` against real PostgreSQL. The main coverage gaps are the missing `startTime !== endTime` invariant check and test on `QuietHoursDtoSchema`, missing assertions for subscriptions, roles, addresses, quiet hours scoping, and bcrypt hashing in `packages/db/prisma/seed.test.ts`, missing definition/enum/delete rule checks in `packages/db/src/index.test.ts`, missing negative tests on four DTO schemas in `packages/shared/src/index.test.ts`, the untouched error branch of `checkDatabaseHealth`, and the fact that CI does not execute any test suite yet.
