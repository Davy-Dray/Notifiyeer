# Review, feat/tooling, 2026-12-19

**Reviewed by**: Fresh review subagent (author model not specified in review request)
**Scope**: 71 files (excluding `pnpm-lock.yaml`), `feat/tooling` vs `0a687e5` (Slice 1: Direct notification loop)
**Verdict**: Changes requested

## Summary

Slice 1 delivers a clean, well-structured vertical slice connecting JWT auth (`jose` + `bcryptjs`), admin direct sends with deterministic channel fallback, durable priority-ready RabbitMQ dispatch with publisher confirms, atomic worker claims (`updateManyAndReturn`), microsecond-accurate keyset cursor pagination, OpenAPI registration, and real authenticated flows in `apps/web`. Overall code clarity, Zod v3 contract reuse, and adherence to strict TypeScript (zero `any`, named exports only) are strong. Four major issues should be fixed before merge: a worker error-handling bug that can falsely record a `failed` attempt after a successful adapter call, unguarded `ack`/`nack` calls in a detached async consumer callback that can crash Node 22 on channel close, incomplete cursor timestamp validation that turns crafted cursors into HTTP `500` errors, and integration/unit test gaps including a vacuous test assertion and zero real-infra integration coverage for `apps/worker`.

## Major

### 🟠 `markSucceeded` runs inside the adapter `try/catch` and requeue drops claimed rows, `apps/worker/src/features/delivery/application/process-delivery.ts:56-90`
**Problem**: `this.repository.markSucceeded(...)` executes inside the same `try` block as `this.adapter.deliver(...)`. If `markSucceeded` throws (for example, a transient PostgreSQL error or timeout after the adapter succeeded), the `catch` block calls `markFailed(...)` and attempts to record a bogus `failed` delivery attempt for a delivery that actually succeeded. Additionally, if `markSucceeded` or `markFailed` throws and `delivery-consumer.ts:91` requeues the message via `channel.nack(msg, false, true)`, the redelivered message fails `claimQueuedDelivery` (`WHERE status = 'queued'`) because the row is already `processing`, causing `exists()` to return `true` and the consumer to `ack` and silently strand the row in `processing`.
**Why it matters**: Transient database errors during completion corrupt delivery audit history (recording `failed` after successful dispatch) or strand deliveries in `processing` permanently until a future stale-claim sweeper exists (Slice 6).
**Suggested fix**: Narrow the `try/catch` so it wraps only `this.adapter.deliver(...)`, and call `markSucceeded` outside that `catch`. Document or handle post-claim persistence failures explicitly so a `processing` row isn't falsely treated as an idempotent duplicate (e.g., separate retry/error log path or ack with a structured error log noting it awaits Slice 6 stale-claim recovery).

### 🟠 Unguarded `channel.ack` / `channel.nack` inside detached async callback, `apps/worker/src/features/delivery/presentation/delivery-consumer.ts:23-93`
**Problem**: Message handling runs inside `void (async () => { ... })()` without a surrounding `try/catch` for `channel.ack(msg)` (line 85) and `channel.nack(msg, false, ...)` (lines 29, 39, 91). If the RabbitMQ channel closes while `useCase.execute` is awaiting PostgreSQL or adapter latency, `amqplib` throws synchronously inside the async callback.
**Why it matters**: On Node.js 22, an unhandled promise rejection terminates the worker process abruptly during a transient broker disconnect, turning a recoverable reconnect into a crash loop.
**Suggested fix**: Attach a `.catch` handler to the async IIFE or wrap `ack`/`nack` in a small helper that checks/catches closed-channel errors and logs a warning (unacked messages are automatically redelivered by RabbitMQ when the channel closes).

### 🟠 Invalid calendar dates in pagination cursor cause HTTP `500` instead of `422`, `apps/api/src/features/deliveries/domain/cursor.ts:4-9`
**Problem**: `DeliveryCursorSchema` validates `createdAtUs` only with `/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/`. Crafted cursors such as `2026-99-99T99:99:99.000000Z` or `2026-02-31T00:00:00.000000Z` pass Zod validation (and V8 `Date.parse` silently rolls over `2026-02-31`), then fail inside PostgreSQL's `::timestamptz` cast in `prisma-delivery-repository.ts:73`, which surfaces as an unhandled `500 Internal Server Error`.
**Why it matters**: Untrusted query input on `GET /api/v1/deliveries?cursor=...` triggers server errors and noisy error logs instead of returning the documented `422 VALIDATION_ERROR`.
**Suggested fix**: Validate that the `YYYY-MM-DDTHH:MM:SS` date/time portion represents a real calendar date/time (e.g., check year/month/day/hour/minute/second bounds and round-trip UTC date components via `new Date(Date.UTC(...))`), throwing `ValidationError` if it rolls over or is out of range.

### 🟠 Missing real-infra integration tests for `apps/worker`, silent skip in API test, and vacuous unit assertion, `apps/api/src/direct-loop.integration.test.ts:154-209`
**Problem**: Three test-adequacy gaps violate the `AGENTS.md` testing contract (`integration test adapters against real PostgreSQL and RabbitMQ`) and Spec 0004 AC-5:
1. `apps/worker` has zero integration tests against real PostgreSQL/RabbitMQ—`PrismaWorkerDeliveryRepository.claimQueuedDelivery` (`updateManyAndReturn`), atomic idempotency under concurrent/duplicate messages, transactional `markSucceeded`/`markFailed`, and `startDeliveryConsumer` ack/nack/malformed-payload branches are untested against real infrastructure.
2. `apps/api/src/direct-loop.integration.test.ts:155` uses `if (!rabbitAvailable) return;` so the test silently passes green when RabbitMQ is down instead of skipping with `it.skipIf(!rabbitAvailable)`. It also never consumes the published message with the worker (leaving messages in the dev queue or racing with a running dev worker), and does not assert `403` when a member fetches another user's delivery/attempts or `GET /api/v1/deliveries/:id/attempts`.
3. `apps/api/src/features/notifications/application/send-direct-notification.test.ts:131-144` runs a second `useCase.execute()` inside `try/catch` where the stub counter `calls` is already `2`, so the stub never throws on calls `3` and `4` and `expect(err).toBeInstanceOf(ServiceUnavailableError)` never executes.
**Why it matters**: The core idempotency, transactional write, and broker-confirm guarantees are unverified against real PostgreSQL and RabbitMQ in automated CI/test runs, and regressions in the consumer or repository adapters can pass `pnpm test` undetected.
**Suggested fix**: Add a worker integration test (using real PostgreSQL + RabbitMQ) covering end-to-end delivery processing, duplicate-delivery idempotency, malformed JSON rejection, and missing-delivery ack; switch `direct-loop.integration.test.ts:155` to `it.skipIf(!rabbitAvailable)` (or verify end-to-end with an isolated test queue/cleanup) and add member-vs-other-user `403` and `/attempts` checks; reset `calls` (or assert `instanceof` on the first rejected promise) in `send-direct-notification.test.ts:131-144`.

## Minor

### 🟡 `publishConfirmed` reuses `correlationId` as AMQP `messageId`, `packages/shared/src/amqp.ts:48`
**Problem**: `const messageId = params.correlationId ?? crypto.randomUUID();` assigns the exact same `messageId` to every delivery published under the same HTTP request (e.g., `email`, `sms`, `push` for one direct send).
**Why it matters**: Sequential publishing masks this today, but concurrent publishing (e.g., Slice 2 broadcasts) will cause `onReturn` listeners to match unroutable returns from sibling messages sharing the same `correlationId`.
**Suggested fix**: Always generate a unique `messageId = crypto.randomUUID()` per published message while keeping `correlationId` for request tracing.

### 🟡 `BrokerClient.connect()` can race with `close()` and leak a connection, `packages/shared/src/amqp.ts:171-228`
**Problem**: `connect()` checks `closing` only at entry (line 172). If `close()` runs while `amqplib.connect(url)` or `createConfirmChannel()` is in flight, `close()` sees `null` handles and returns, and `connect()` then assigns `connection`/`channel` and leaves an open broker connection running.
**Why it matters**: Graceful shutdown during a background reconnect can leak sockets and keep the process alive or log spurious errors after shutdown begins.
**Suggested fix**: Re-check `if (closing)` after each async setup step in `connect()`, closing the newly created connection and returning without assigning module state.

### 🟡 `markDeliveriesFailed` lacks a `status: "queued"` guard, `apps/api/src/features/notifications/infrastructure/prisma-notification-repository.ts:77-86`
**Problem**: `db.delivery.updateMany` filters only by `id: { in: deliveryIds }`.
**Why it matters**: If a RabbitMQ channel closes or errors after the broker actually enqueued a message but before publisher confirmation returned, `publishConfirmed` rejects and `markDeliveriesFailed` can overwrite a delivery that the worker has already transitioned to `processing` or `sent`.
**Suggested fix**: Add `status: "queued"` to the `where` clause of `markDeliveriesFailed`.

### 🟡 `Promise.all` over `tx.delivery.create` inside an interactive Prisma transaction, `apps/api/src/features/notifications/infrastructure/prisma-notification-repository.ts:53-66`
**Problem**: Multiple `tx.delivery.create` calls are launched concurrently with `Promise.all` on a single Prisma interactive transaction client.
**Why it matters**: Interactive transactions share one database connection; sequential `for...of` awaits avoid Prisma concurrency surprises/warnings while preserving deterministic `email`, `sms`, `push` insert order.
**Suggested fix**: Replace `Promise.all(...)` with a sequential `for (const target of input.targets)` loop inside `$transaction`.

### 🟡 Secondary DB failure masks broker publish error, `apps/api/src/features/notifications/application/send-direct-notification.ts:60-70`
**Problem**: If `this.repository.markDeliveriesFailed(...)` throws inside the publish `catch` block, the original broker error is replaced and the client receives `500 INTERNAL_ERROR` instead of `503 SERVICE_UNAVAILABLE` with `{ notificationId, queuedDeliveryIds, failedDeliveryIds }`.
**Why it matters**: Operators lose the diagnostic IDs of which deliveries were stranded during a simultaneous DB/broker incident.
**Suggested fix**: Catch errors from `markDeliveriesFailed` separately, or attach/preserve context so the API still responds with `503` (or logs both errors cleanly).

### 🟡 Domain and application layers transitively import Express and Pino via `shared/errors.ts`, `apps/api/src/shared/errors.ts:1-4`
**Problem**: `auth-use-cases.ts`, `send-direct-notification.ts`, `delivery-read-use-cases.ts`, and `deliveries/domain/cursor.ts` import error classes (`ConflictError`, `UnauthorizedError`, `NotFoundError`, `ForbiddenError`, `ValidationError`, `ServiceUnavailableError`) from `shared/errors.ts`, which imports `express`, `zod`, and `@notifyeer/shared/logger` at the top level.
**Why it matters**: Clean Architecture in `AGENTS.md` states outer layers depend on inner layers and domain/application stay free of framework imports; bundling Express error middleware alongside error classes couples inner layers to HTTP transport.
**Suggested fix**: Split pure `AppError` subclasses into a framework-free module (e.g., `shared/domain-errors.ts`) and keep `createErrorHandler` in `shared/error-middleware.ts`.

### 🟡 Timing side-channel on `login` for unknown email, `apps/api/src/features/auth/application/auth-use-cases.ts:37-45`
**Problem**: `login()` returns `UnauthorizedError` immediately when `!stored`, skipping `bcrypt.compare`.
**Why it matters**: Response latency distinguishes registered emails from unregistered ones even though the error message is identical (AC-1).
**Suggested fix**: Compare against a precomputed dummy bcrypt hash (cost 10) when `!stored` before throwing `UnauthorizedError` (low priority for a local learning console, easy hardening).

### 🟡 Full `User` rows (including `passwordHash`) loaded when only public fields are needed, `apps/api/src/features/users/infrastructure/prisma-user-repository.ts:10`
**Problem**: `PrismaUserRepository.listUsers` (and `PrismaAuthUserRepository.findById` at `prisma-auth-user-repository.ts:20`, plus `PrismaNotificationRepository.findRecipientWithPreferences` at `prisma-notification-repository.ts:14`) fetches full `User` rows including `passwordHash` and strips the hash only in JS via `toUserDto`.
**Why it matters**: While DTOs omit `passwordHash`, avoiding fetching hashes except in `findByEmail` is better defense-in-depth and prevents accidental leakage if a mapper or log statement changes later.
**Suggested fix**: Use explicit Prisma `select` projections excluding `passwordHash`.

### 🟡 `processingStartedAt` not cleared on `sent` / `failed`, `apps/worker/src/features/delivery/infrastructure/prisma-worker-delivery-repository.ts:80-86`
**Problem**: Neither `markSucceeded` (lines 80-86) nor `markFailed` (lines 111-116) resets `processingStartedAt: null`.
**Why it matters**: Contradicts Spec 0002's state transition contract (lines 151-152: clears `processing_started_at = null` on transition to `sent`/`failed`) and leaves stale timestamps on completed rows.
**Suggested fix**: Set `processingStartedAt: null` in both `markSucceeded` and `markFailed` updates.

### 🟡 Shutdown does not await HTTP server close or drain in-flight work, `apps/api/src/index.ts:30-36`
**Problem**: Both `apps/api/src/index.ts:30-36` and `apps/worker/src/index.ts:65-71` call `server.close()` / `healthServer.close()` without awaiting completion or draining active delivery processing before `broker.close()`, `prisma.$disconnect()`, and `process.exit(0)`.
**Why it matters**: Container restarts can cut off in-flight HTTP responses or disconnect Prisma/RabbitMQ underneath an active worker delivery.
**Suggested fix**: Await `server.close` (with a bounded timeout) and cancel consumer / wait for active delivery promises before closing broker and database clients.

### 🟡 Radix `Select` hidden native input lacks `id` / `name` attribute, `apps/web/src/components/ui/Select.tsx:60-66`
**Problem**: `RadixSelect.Root` does not accept or forward a `name` prop, so Radix's hidden bubble `<select>` renders without an `id` or `name` (flagged by Chrome DevTools as `A form field element should have an id or name attribute`, count 3, on views rendering `Select` such as `/` and `/logs`).
**Why it matters**: Minor form accessibility/autofill hygiene warning reported during `/check verify`.
**Suggested fix**: Add an optional `name?: string` prop to `SelectProps` and pass `name={name ?? triggerId}` to `RadixSelect.Root`.

### 🟡 `AuthShellContext` hydration race and duplicate `401` toasts, `apps/web/src/context/AuthShellContext.tsx:86-128`
**Problem**: `hydrate()` does not abort or guard stale responses with a request-generation counter, so clicking `Sign out` or signing in while `retryHydration()` is in flight can be overwritten by the stale `/auth/me` result. In addition, the `setUnauthorizedHandler` callback (lines 142-150) fires a toast on every `401`, so parallel requests (such as `DeliveryDetailDrawer` calling `/deliveries/:id` and `/attempts` together) show two identical `"Session expired"` toasts.
**Why it matters**: Causes confusing UI flashes and stale auth state transitions under slow networks or expired sessions.
**Suggested fix**: Track a monotonic ref (or `AbortController`) in `hydrate()` and ignore stale completions; guard the unauthorized handler so repeated `401`s while already signing out (or within the same auth session) emit a single toast.

### 🟡 Uncancelled overlapping fetches in `OverviewPage` and `LogsPage`, `apps/web/src/pages/LogsPage.tsx:49-79`
**Problem**: Manual `Refresh` / `loadMore` in `LogsPage.tsx` (and manual/500ms follow-up `loadDeliveries` in `OverviewPage.tsx:78-92,175-181`) do not cancel or sequence prior in-flight requests. If a user clicks `Refresh` while `Load more` is pending on `/logs`, the late `loadMore` response appends stale page 2 rows onto the freshly reset page 1 (potentially duplicating or mixing rows).
**Why it matters**: Produces inconsistent tables when users click Refresh rapidly or under slow API latency.
**Suggested fix**: Track an active `AbortController` or request-sequence ref per list view so newer page-1 refreshes invalidate older `loadFirstPage` and `loadMore` completions.

### 🟡 Missing web component coverage for Quick Send, hydration error paths, Sign out, and drawer Retry, `apps/web/src/pages/DirectNotificationLoop.test.tsx:46-347`
**Problem**: New branching UI flows are not tested: Overview Quick Send form submit (payload, toast, form reset, error alert, member hiding already tested), `AuthShellContext` mount `401` silent clear vs network/`5xx` retryable error alert (`App.tsx:65-99`), sidebar `Sign out` button redirect (`Sidebar.tsx:22-26`), and `DeliveryDetailDrawer` error/Retry state.
**Why it matters**: Those are the primary error and auth-recovery paths for AC-7.
**Suggested fix**: Add focused React Testing Library cases for Quick Send submission/error, hydration `401` and `5xx` recovery, Sign out, and drawer error + Retry.

### 🟡 Pre-existing `seed.test.ts` hits default 5000ms timeout under parallel load, `packages/db/prisma/seed.test.ts:26-76`
**Problem**: Noted by `/check verify`: the second test spawns two sequential `pnpm --filter @notifyeer/db seed` subprocesses inside one `it(...)` with the default 5000ms Vitest timeout, hitting 5023ms under parallel test execution. (Pre-existing from Spec 0002, not introduced by this diff.)
**Why it matters**: Causes flaky test failures unrelated to product code changes.
**Suggested fix**: Pass an explicit timeout (e.g., `15_000`) to that test case or reduce subprocess overhead by invoking the seed logic directly in a single runner process.

## Nits

- ⚪ `packages/shared/src/index.ts:196`, `RegisterRequestSchema` limits `password` to 72 characters rather than bcrypt's 72 UTF-8 byte limit (multi-byte characters beyond 72 bytes are silently truncated by bcrypt).
- ⚪ `packages/shared/src/index.ts:306`, `WorkerEnvSchema` (containing a default `RABBITMQ_URL` with dev credentials) is exported from the browser-safe root entry imported by `apps/web`; consider keeping worker env schemas inside `apps/worker/src/shared/config.ts`.
- ⚪ `apps/api/src/shared/config.ts:5`, `DATABASE_URL` is marked `.optional()` in `ApiEnvSchema` even though PostgreSQL is required at runtime.
- ⚪ `apps/api/src/app.ts:61`, `GET /health` calls the global `checkDatabaseHealth()` singleton instead of checking `deps.db` when injected.
- ⚪ `apps/api/src/features/auth/presentation/auth-middleware.ts:9`, `authHeader?.startsWith("Bearer ")` is case-sensitive rather than RFC 7235 case-insensitive (`/^Bearer\s+/i`).
- ⚪ `apps/api/src/features/deliveries/infrastructure/prisma-delivery-repository.ts:103`, `ORDER BY created_at DESC, id DESC` cannot use `id` in Spec 0002's `(created_at DESC)` / `(user_id, created_at DESC)` indexes for tie-breaking (negligible now; add composite indexes with `id DESC` if large same-timestamp bursts occur).
- ⚪ `apps/worker/src/features/delivery/presentation/delivery-consumer.ts:21`, consumer cancellation (`msg === null`) returns silently without logging a warning or triggering recovery.
- ⚪ `apps/web/src/pages/LoginPage.tsx:148-153`, local seeded credentials banner renders unconditionally; consider gating behind `import.meta.env.DEV`.
- ⚪ `apps/web/src/pages/OverviewPage.tsx:183`, `sendError` displays `ApiClientError.message` (`"Request validation failed"`) without surfacing `details` on `422` validation responses (same pattern in `LoginPage.tsx:42`).

## Strengths

- Clean, readable feature slicing (`domain`, `application`, `infrastructure`, `presentation`) across both `apps/api` and `apps/worker` with strict TypeScript, zero `any`, and named exports only.
- Microsecond-precision keyset pagination (`to_char(created_at AT TIME ZONE 'UTC', ...)` + parameterized row-value comparison `(created_at, id) < (...)`) prevents skipping rows created in the same millisecond and is genuinely covered by an integration test in `direct-loop.integration.test.ts:258-292`.
- Strong auth hygiene: `role: "member"` is hardcoded on registration, `passwordHash` is omitted from all DTOs and OpenAPI schemas, `GET /api/v1/auth/me` re-verifies the user exists in PostgreSQL, and `jose` explicitly pins `algorithms: ["HS256"]`.
- `BrokerClient.publishConfirmed` uses `mandatory: true`, `persistent: true`, and publisher confirms, and `apps/web` cleanly mounts `ToastProvider` above `AuthShellProvider` with Zod response validation in `api-client.ts`.
- All new public Express routes are registered in `apps/api/src/openapi.ts` with Bearer security metadata and shared Zod v3 schemas.

## Test coverage

Unit tests cover `packages/shared` contracts (mostly happy path plus a few negative cases), API config, worker config, channel resolution/fallback, cursor encode/decode, auth use cases, delivery read scoping, `ProcessDeliveryUseCase`, and `SimulatedChannelAdapter` without infrastructure mocks, and web tests cover navigation, health states, `api-client` Bearer/`401` exclusion, `/login` sign-in and register tabs, member `/users` redirect, `/logs` pagination, and the detail drawer. However, **Major** gaps remain: zero real-infra integration tests in `apps/worker`, silent green return when RabbitMQ is down in `apps/api/src/direct-loop.integration.test.ts:155`, no member-vs-other-user `403` or `/attempts` integration assertion, a vacuous `catch` assertion in `apps/api/src/features/notifications/application/send-direct-notification.test.ts:131-144`, missing UI tests for Quick Send submission, `AuthShellContext` `401`/`5xx` hydration, Sign out, and drawer Retry, plus the pre-existing 5000ms timeout flake in `packages/db/prisma/seed.test.ts`.
