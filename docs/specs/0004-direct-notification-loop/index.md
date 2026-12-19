# 0004. Direct notification loop

**Date**: 2026-12-19
**Status**: In Progress

## Summary

Notifyeer's first vertical slice connects every layer of the system into one working loop: a user signs in with a signed JSON Web Token (a compact token that proves identity on each request), an admin sends a direct notification to one recipient through the Express API, the API writes the records to PostgreSQL and publishes a small job message to RabbitMQ, the background worker claims the job idempotently and runs a simulated delivery adapter, and the companion web app triggers sends and displays delivery history with attempt logs. Reusing the Spec 0002 database schema with zero migrations keeps this slice thin while locking in the durable RabbitMQ topology and authorization boundaries that Slices 2 through 7 build on.

## Requirements

**User stories**:
- As a user, I want to register an account or sign in with my email and password so that I can authenticate with the API and companion web console.
- As an admin, I want to send a direct notification to any user and inspect all deliveries and attempt logs across the system so that I can verify the end to end pipeline works.
- As a member, I want to view my own delivery history and attempt details without seeing other users' notifications or accessing admin send controls.

**Acceptance criteria**:
- **AC-1**: `POST /api/v1/auth/register` normalizes `email` (`trim().toLowerCase()`, max 255 chars), validates `password` (8 to 72 chars) and trimmed non empty `displayName` (1 to 120 chars), creates a new user with `role: "member"`, a bcrypt hashed password (cost `10`), and all three default `user_channel_preferences` rows (`email` enabled with the normalized email address, `sms` and `push` disabled) inside one PostgreSQL transaction (mapping PostgreSQL unique violation `P2002` to `409 Conflict`), returning `201 Created` with a signed HS256 JWT (`24h` expiry) and `UserDto` (never `passwordHash`). `POST /api/v1/auth/login` normalizes `email`, verifies credentials, and returns `200 OK` with a JWT and `UserDto`, or `401 Unauthorized` without revealing whether the email exists. `GET /api/v1/auth/me` validates the `Authorization: Bearer` token, loads the current user row from PostgreSQL by JWT `sub`, and returns `200 OK` with `{ user: UserDto }` (or `401 Unauthorized` when missing, invalid, expired, or the user no longer exists).
- **AC-2**: `GET /api/v1/users` (sorted by `displayName ASC, email ASC`) and `POST /api/v1/notifications/direct` require an authenticated `admin` caller (enforced via the signed JWT `role` claim) and return `403 Forbidden` for `member` callers. `GET /api/v1/deliveries`, `GET /api/v1/deliveries/:id`, and `GET /api/v1/deliveries/:id/attempts` return all matching records for `admin` callers, while `member` callers receive only deliveries where `delivery.userId` matches their own user ID and receive `403 Forbidden` when requesting another user's delivery or attempts.
- **AC-3**: An admin calling `POST /api/v1/notifications/direct` with `recipientUserId`, trimmed non empty `title` (1 to 200 chars), trimmed non empty `body` (1 to 10000 chars), and optional `priority` (default `normal`) and `metadata` (optional JSON object up to 16 KB, omitted or null stored as SQL `NULL`) writes one `notifications` row (`subjectId: null`, `createdByUserId` from the authenticated JWT subject) and one `queued` `deliveries` row per deliverable enabled channel preference of the recipient (trimming `pref.address` uniformly, resolving non empty `pref.address` or `user.email` for `email`, skipping `sms` or `push` when trimmed `pref.address` is empty, and falling back to one `email` delivery using `user.email` when no deliverable enabled channel exists; rows ordered deterministically by channel `email`, `sms`, `push`), publishes one `{ deliveryId, correlationId }` message per created delivery sequentially with publisher confirms and `mandatory: true` to the durable RabbitMQ direct exchange (`notifyeer.direct`, routing key `deliveries.dispatch`) bound to the durable priority capable queue (`notifyeer.deliveries`, `x-max-priority: 10`), and returns `202 Accepted` with the created `NotificationDto` and `deliveries: DeliveryDto[]`.
- **AC-4**: If RabbitMQ is disconnected, unroutable, or publisher confirmation fails after the API writes `notifications` and `deliveries` to PostgreSQL, the API marks only the unpublished `deliveries` rows as `failed` with a readable `lastError` value and returns `503 Service Unavailable` with `{ error: { code: "SERVICE_UNAVAILABLE", message, details: { notificationId, queuedDeliveryIds, failedDeliveryIds } } }`, leaving an accurate audit state instead of stranded `queued` rows.
- **AC-5**: `apps/worker` asserts the same durable RabbitMQ topology (`notifyeer.direct` -> `notifyeer.deliveries`) on connect and reconnect, consumes messages with bounded `prefetch: 10`, validates each payload with Zod (logging `error` and calling `nack(msg, false, false)` on malformed JSON or schema failure; logging `warn` and calling `ack` if `deliveryId` does not exist in PostgreSQL; calling `nack(msg, false, true)` on transient database errors), and performs an atomic conditional claim via `updateManyAndReturn` (`queued` to `processing`, setting `processingStartedAt` and incrementing `attemptCount`). If zero rows match (already `processing`, `sent`, or `failed`), the worker logs and `ack`s idempotently without redelivering. Otherwise it loads the parent notification, runs the simulated channel adapter (supporting optional `SIMULATED_DELIVERY_DELAY_MS`, default `0` in tests and `150` in local dev), and inside one `prisma.$transaction` writes an immutable `delivery_attempts` row (`attemptNumber` from claimed `attemptCount`, `status: "succeeded"`, structured JSON `providerResponse`, `durationMs`) and updates the delivery to `sent` with `sentAt`, then `ack`s the message. Unexpected adapter errors transactionally write a `failed` attempt row (`providerResponse: null`, truncated `errorMessage`) and set delivery `status` to `failed` with `lastError`, then `ack`.
- **AC-6**: `GET /api/v1/deliveries` supports keyset cursor pagination (`cursor`, `limit` default `20`, max `100`) ordered by `(created_at DESC, id DESC)` using exact PostgreSQL `Timestamptz(6)` microsecond timestamps in the cursor so rows created in the same millisecond are never skipped, returning `{ data: DeliveryDto[], nextCursor: string | null }` with flat `DeliveryDto` items. `GET /api/v1/deliveries/:id` returns the delivery plus its parent `notification` summary (`id`, `title`, `body`, `priority`, `metadata`, `createdByUserId`, `createdAt`), and `GET /api/v1/deliveries/:id/attempts` returns `{ data: DeliveryAttemptDto[] }` ordered by `attemptNumber ASC`. Every new public route and Zod v3 contract is registered in `apps/api/src/openapi.ts` with Bearer security metadata and rendered in `/docs`.
- **AC-7**: `apps/web` mounts `ToastProvider` above `AuthShellProvider` and replaces the Spec 0003 dev preview auth default with real JWT authentication stored in `localStorage` under `notifyeer-token`, hydrating via `GET /api/v1/auth/me` on mount (showing a loading state while hydrating; clearing token and redirecting silently on mount `401`; preserving token with a retryable error banner on network or `5xx` failure), redirecting unauthenticated users to `/login` (supporting Sign in and Register tabs, both redirecting to `/` on success, and redirecting already authenticated visitors from `/login` to `/`), keeping `/design` dev only outside the auth guard, hiding `/users` from members (and redirecting direct member visits to `/`), adding a Sign out button in the sidebar footer, and signing out to `/login` with a toast on any `401` response from authenticated requests (excluding `/auth/login` and `/auth/register`). Overview (`/`) displays the live Stack Readiness card, an admin only Send Direct Notification form (recipient picker from `GET /api/v1/users`, title, body, priority selector, submit with toast feedback, form reset, and an immediate plus 500ms follow up refresh), and a Recent Deliveries table (`limit: 10`, flat columns: Status, Channel, Recipient, Priority, Attempts, Created) with manual Refresh. `/logs` displays cursor paginated deliveries with the same flat columns, manual Refresh, a Load more button when `nextCursor` is present, and a right side detail drawer fetching `GET /api/v1/deliveries/:id` and `GET /api/v1/deliveries/:id/attempts` in parallel.
- **AC-8**: Feature code in `apps/api` and `apps/worker` follows Clean Architecture (`domain`, `application`, `infrastructure`, `presentation`) with strict TypeScript, named exports only, Zod startup environment validation (`JWT_SECRET` min 32 chars and `JWT_EXPIRES_IN` matching `/^\d+(s|m|h|d)$/` in API; `SIMULATED_DELIVERY_DELAY_MS` integer `>= 0` in worker), unit tests for domain and application logic without infrastructure mocks, integration tests against real PostgreSQL and RabbitMQ, and React Testing Library tests in `apps/web`. `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `pnpm test` all pass cleanly.

## Decision

**Chosen option**: Option 1: Thin end to end vertical slice with stateless HS256 JWT auth, zero schema migrations, priority ready RabbitMQ `deliveryId` dispatch, and atomic worker claim idempotency.

Build Slice 1 across `packages/shared`, `apps/api`, `apps/worker`, and `apps/web` using stateless `jose` HS256 JWTs with `bcryptjs` password hashing, recipient channel preference resolution with `email` fallback, durable priority ready RabbitMQ queuing carrying only `deliveryId` and `correlationId`, atomic PostgreSQL state claims in the worker, cursor paginated delivery reads, and real authenticated web flows on `/login`, `/`, and `/logs`.

**Implementation skills**: `prisma-client-api` (`prisma/skills`, `.agents/skills/prisma-client-api/`) · `vitest` (`antfu/skills`, `.agents/skills/vitest/`) · `react-router` (`remix-run/react-router`, `.agents/skills/react-router/`) · `tailwind-design-system` (`wshobson/agents`, `.agents/skills/tailwind-design-system/`)

## Rationale

Reasoning, evaluated alternatives, and tradeoffs: see [rationale.md](rationale.md).

## Feature design

**Data model sketch** (reuses Spec 0002 with zero migrations):

| Entity | Primary Key | Foreign Keys | Cardinality & Constraints | Slice 1 Usage |
|---|---|---|---|---|
| `users` | `id` (UUID) | none | `email` unique; 1:N to preferences, notifications, deliveries | Created on register (`role: "member"`), verified on login, listed by admins |
| `user_channel_preferences` | `id` (UUID) | `user_id` -> `users.id` (Cascade) | unique `(user_id, channel)` | All 3 rows created on register (`email` enabled, `sms`/`push` disabled); read on direct send |
| `notifications` | `id` (UUID) | `created_by_user_id` -> `users.id` (SetNull), `subject_id` -> `subjects.id` (NULL in Slice 1) | 1:N to `deliveries` | Parent message (`title`, `body`, `priority`, `metadata`) |
| `deliveries` | `id` (UUID) | `notification_id` -> `notifications.id` (Cascade), `user_id` -> `users.id` (Cascade) | unique `(notification_id, user_id, channel)`; indexed on `(created_at DESC)` and `(user_id, created_at DESC)` | One row per resolved channel; tracks `queued` -> `processing` -> `sent` or `failed` |
| `delivery_attempts` | `id` (UUID) | `delivery_id` -> `deliveries.id` (Cascade) | unique `(delivery_id, attempt_number)` | Immutable attempt log with `status`, `provider_response`, `duration_ms`, `error_message` |

**State transitions**:
- `Delivery.status` in Slice 1:
  - `queued` -> `failed` (API publisher confirm fails after PostgreSQL write; sets `lastError`)
  - `queued` -> `processing` (worker atomic conditional claim; sets `processingStartedAt`, increments `attemptCount`)
  - `processing` -> `sent` (simulated adapter succeeds; sets `sentAt`, writes `DeliveryAttempt` with `status: "succeeded"`)
  - `processing` -> `failed` (unexpected adapter failure; sets `lastError`, writes `DeliveryAttempt` with `status: "failed"`)
- States `held` (Slice 5) and `dead_letter` (Slice 6) remain untouched in Slice 1.

**RabbitMQ topology and message contract** (exported from `@notifyeer/shared/amqp` so API and worker share exact names):
- Exchange: `notifyeer.direct` (type `direct`, `durable: true`)
- Queue: `notifyeer.deliveries` (`durable: true`, arguments `{ "x-max-priority": 10 }`)
- Binding: `notifyeer.direct` -> `notifyeer.deliveries` with routing key `deliveries.dispatch`
- Broker reconnect and confirmation semantics: `BrokerClient` supports an `onConnect` callback invoked on every initial connect and reconnect (used by `apps/api` to reassert topology and by `apps/worker` to reassert topology and restart consumption), triggers reconnect on unexpected `channel` close as well as `connection` close, and exposes an async confirmed publish helper (`publishConfirmed`) that sets `mandatory: true`, awaits broker confirmation, and rejects on channel error, close, or unroutable `return` event.
- Message payload (`DeliveryDispatchMessageSchema`): `{ deliveryId: string (uuid), correlationId: string (uuid) }`, published with `persistent: true`, `contentType: "application/json"`, and `priority` mapped from `NotificationPriority` (`low: 1`, `normal: 4`, `high: 7`, `urgent: 10`) so Slice 3 priority ordering works with zero topology changes.

**API surface**:

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/auth/register` | `POST` | `email: string` (req, max 255), `password: string` (req, 8..72), `displayName: string` (req, trimmed 1..120) | `201`: `{ token: string, user: UserDto }` | public | `400` bad JSON, `409` duplicate email, `422` validation |
| `/api/v1/auth/login` | `POST` | `email: string` (req, trimmed/lower), `password: string` (req, non empty) | `200`: `{ token: string, user: UserDto }` | public | `400` bad JSON, `401` invalid credentials, `422` validation |
| `/api/v1/auth/me` | `GET` | none | `200`: `{ user: UserDto }` | bearer (DB verified) | `401` missing, invalid, or deleted user |
| `/api/v1/users` | `GET` | `limit?: number` (default 50, max 100) | `200`: `{ data: UserDto[] }` (sorted `displayName ASC, email ASC`) | bearer (`admin`) | `401`, `403` member caller, `422` invalid limit |
| `/api/v1/notifications/direct` | `POST` | `recipientUserId: uuid` (req), `title: string` (req, trimmed 1..200), `body: string` (req, trimmed 1..10000), `priority?: NotificationPriority` (opt, default `normal`), `metadata?: Record<string, unknown> \| null` (opt, max 16 KB) | `202`: `{ notification: NotificationDto, deliveries: DeliveryDto[] }` | bearer (`admin`) | `400` bad JSON, `401`, `403` member caller, `404` recipient not found, `422` validation, `503` broker publish failed |
| `/api/v1/deliveries` | `GET` | `cursor?: string` (opt, base64url JSON `{ createdAtUs, id }`), `limit?: number` (opt, default 20, max 100) | `200`: `{ data: DeliveryDto[], nextCursor: string \| null }` | bearer (`admin` all, `member` own) | `401`, `422` invalid cursor or limit |
| `/api/v1/deliveries/:id` | `GET` | `id: uuid` (path) | `200`: `DeliveryDetailDto` (`DeliveryDto` fields plus `notification: NotificationSummaryDto`) | bearer (`admin` all, `member` own) | `401`, `403` other user's delivery, `404` not found, `422` invalid uuid |
| `/api/v1/deliveries/:id/attempts` | `GET` | `id: uuid` (path) | `200`: `{ data: DeliveryAttemptDto[] }` | bearer (`admin` all, `member` own) | `401`, `403` other user's delivery, `404` not found, `422` invalid uuid |

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| `POST /api/v1/auth/register` | `user.email` | Input `email`, normalized with `trim().toLowerCase()`, max 255 chars |
| `POST /api/v1/auth/register` | `user.role` | Hardcoded `"member"` in domain use case (never accepted from client input) |
| `POST /api/v1/auth/register` | `user.passwordHash` | Computed via `bcryptjs.hash(password, 10)` |
| `POST /api/v1/auth/register` | Default `user_channel_preferences` | Created in the same Prisma transaction: `email` (`enabled: true, address: normalizedEmail`), `sms` (`enabled: false, address: null`), `push` (`enabled: false, address: null`) |
| `POST /api/v1/auth/login` and `register` | `token` (JWT) | Signed with `jose` (`HS256`), secret from `JWT_SECRET`, expiry from `JWT_EXPIRES_IN` (default `"24h"`), claims `{ sub: user.id, role: user.role, email: user.email }` |
| `GET /api/v1/auth/me` | `user` (`UserDto`) | Queried from PostgreSQL `users` table by JWT `sub` claim (`401` if not found) |
| `POST /api/v1/notifications/direct` | `notification.createdByUserId` | Authenticated JWT `sub` claim |
| `POST /api/v1/notifications/direct` | `notification.priority` and `delivery.priority` | Input `priority` if provided, else `"normal"`, copied onto every created `deliveries` row |
| `POST /api/v1/notifications/direct` | `delivery.channel` and `delivery.recipientAddress` | Recipient's enabled `user_channel_preferences` rows (`pref.address?.trim() || user.email` for `email`; `sms` and `push` require non empty trimmed `pref.address` or are skipped); if zero deliverable channels remain, falls back to `{ channel: "email", recipientAddress: user.email }` |
| `POST /api/v1/notifications/direct` | `delivery.maxAttempts` | Prisma schema default `3` (from Spec 0002) |
| `POST /api/v1/notifications/direct` | `correlationId` in AMQP message | Incoming `x-request-id` header only when it validates as a UUID, else `crypto.randomUUID()` generated by API request middleware |
| Worker delivery processing | `deliveryAttempt.attemptNumber` | Returned `attemptCount` from atomic `deliveries.updateManyAndReturn` claim |
| Worker delivery processing | `deliveryAttempt.durationMs` | Measured elapsed milliseconds around the simulated adapter call (`Math.max(0, Math.round(performance.now() - start))`) |
| Worker delivery processing | `deliveryAttempt.attemptedAt` | PostgreSQL `DEFAULT NOW()` on `delivery_attempts.attempted_at` |
| Worker delivery processing | `deliveryAttempt.providerResponse` and `errorMessage` | On success: structured JSON `{ simulated: true, adapter: "simulated-" + channel, recipient: recipientAddress, messageId: "sim_" + uuid, deliveredAt: ISO8601 }` and `errorMessage: null`; on error: `providerResponse: null` and truncated error message (max 1000 chars) |
| `GET /api/v1/deliveries` | `nextCursor` | Base64url encoded JSON `{ createdAtUs, id }` from the exact PostgreSQL `Timestamptz(6)` microsecond string (`to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`) and `id` of the last item when `limit + 1` rows were fetched, else `null` |
| Web Overview (`/`) recipient picker | Recipient list (`id`, `displayName`, `email`) | `GET /api/v1/users` (fetched only when `auth.role === "admin"`) |
| Web `/logs` detail drawer | Notification title, body, delivery metadata, and attempt history | Parallel `GET /api/v1/deliveries/:id` (delivery + `notification` summary) and `GET /api/v1/deliveries/:id/attempts` |

**Key invariants**:
- Every `UserDto` returned by any endpoint omits `passwordHash`.
- Self registration can never create an `admin` user; role assignment is server controlled.
- Every direct send to an existing recipient produces at least one `Delivery` row (via the `email` fallback when all channels are disabled or missing non empty addresses).
- A `Delivery` row can only transition from `queued` to `processing` once per attempt via an atomic conditional update (`WHERE id = $1 AND status = 'queued'`), preventing duplicate simulated deliveries on RabbitMQ redelivery, and completion writes `delivery_attempts` plus updates `deliveries` atomically in one `prisma.$transaction`.
- Every public Express route uses Zod v3 schemas from `@notifyeer/shared` for request validation and is registered in `apps/api/src/openapi.ts`.
- Typed domain errors map cleanly in Express error middleware to `{ error: { code, message, details? } }` using canonical codes: `BAD_REQUEST` (`400`, including malformed JSON from `express.json()`), `UNAUTHORIZED` (`401`), `FORBIDDEN` (`403`), `NOT_FOUND` (`404`, including unmatched API routes), `CONFLICT` (`409`), `VALIDATION_ERROR` (`422`), `SERVICE_UNAVAILABLE` (`503`), and `INTERNAL_ERROR` (`500`, never leaking stack traces).

**Security model**:
- Public endpoints: `GET /health`, `GET /docs`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`.
- Authenticated endpoints (valid `Authorization: Bearer <jwt>`): `GET /api/v1/auth/me`, `GET /api/v1/deliveries`, `GET /api/v1/deliveries/:id`, `GET /api/v1/deliveries/:id/attempts`.
- Admin only endpoints (`role === "admin"`, `403 Forbidden` for `member`): `GET /api/v1/users`, `POST /api/v1/notifications/direct`.
- Resource scoping for `member`: `GET /api/v1/deliveries` filters by `userId = auth.id`; `GET /api/v1/deliveries/:id` and `GET /api/v1/deliveries/:id/attempts` verify `delivery.userId === auth.id` and return `403 Forbidden` otherwise.
- Browser token handling: `apps/web` stores the JWT in `localStorage` under `notifyeer-token`, attaches it as `Authorization: Bearer <token>`, clears it on sign out or any `401` response, and redirects unauthenticated users to `/login`.
- Login error responses never distinguish unknown email from wrong password (`401 Invalid email or password`).
- No regulated compliance scope (PCI, HIPAA, SOC2) applies to this learning project; standard credential hygiene still applies (bcrypt cost 10, minimum 32 character `JWT_SECRET` from environment variables, never committed secrets).

**Configuration required**:
- `JWT_SECRET` (`apps/api`, required, min 32 chars): HMAC signing secret for HS256 access tokens (dev value added to `.env.example` and `.env`).
- `JWT_EXPIRES_IN` (`apps/api`, optional, default `"24h"`): JWT expiration duration string accepted by `jose`.
- `SIMULATED_DELIVERY_DELAY_MS` (`apps/worker`, optional, integer `>= 0`, default `0`; set to `150` in `compose.yaml` dev environment): artificial delay in milliseconds for the simulated channel adapter so status transitions are observable in development without slowing automated tests.

**Critical test scenarios**:
- Happy path (end to end): Admin logs in, calls `POST /api/v1/notifications/direct` for a seeded recipient, receives `202 Accepted`, worker consumes from real RabbitMQ, transitions `queued` -> `processing` -> `sent`, writes a `succeeded` `delivery_attempts` row, and `GET /api/v1/deliveries/:id` plus `GET /api/v1/deliveries/:id/attempts` return the completed record, verifies **AC-1**, **AC-3**, **AC-5**, **AC-6**.
- Channel fallback: Admin sends a direct notification to a user whose channel preferences are all disabled (or `sms`/`push` enabled with null address); API falls back to `email` using `user.email` and queues one delivery, verifies **AC-3**.
- Broker failure case: RabbitMQ is unavailable during `POST /api/v1/notifications/direct`; API marks created deliveries `failed` with `lastError` and returns `503 Service Unavailable`, verifies **AC-4**.
- Worker idempotency: Publishing the same `deliveryId` twice (or redelivering after `sent`) causes the second message to match zero rows in the atomic claim and `ack` without creating a second `delivery_attempts` row, verifies **AC-5**.
- Auth and permission checks: Member registers via `POST /api/v1/auth/register` (always gets `role: "member"` and 3 default preferences), receives `403 Forbidden` on `GET /api/v1/users`, `POST /api/v1/notifications/direct`, and another user's `GET /api/v1/deliveries/:id`, while seeing only their own rows on `GET /api/v1/deliveries`, verifies **AC-1**, **AC-2**.
- Web console flow: Unauthenticated visitor redirects to `/login`, signs in as admin, sends a direct notification from Overview (`/`), refreshes `/logs`, clicks a row to open the detail drawer showing notification content and attempt logs, and signs out cleanly, verifies **AC-7**.

## Build plan

Ordered for Notifyeer's **Tracer Bullet** approach: stand up the shared contracts and thin vertical backend pipe first (auth -> direct send -> RabbitMQ -> worker simulated delivery), then expose the read and OpenAPI surface, then wire the companion web app, and close with comprehensive unit, integration, and component tests. No database migration is required because Spec 0002 already created all tables and indexes.

1. **Shared contracts and RabbitMQ topology**: Add Slice 1 request, response, error envelope, cursor pagination, and `DeliveryDispatchMessageSchema` Zod v3 schemas in `packages/shared/src/index.ts`; extend `BrokerClient` in `packages/shared/src/amqp.ts` with `onConnect` reconnect hooks, unexpected channel close recovery, `assertDeliveryTopology`, and `publishConfirmed` (`mandatory: true` plus confirmation await), satisfies **AC-1**, **AC-3**, **AC-4**, **AC-5**, **AC-6**.
2. **API config, domain errors, and auth vertical slice**: Install `bcryptjs` (v3 with built in types) and `jose` in `apps/api`, add Zod startup env validation (`JWT_SECRET` min 32 chars, `JWT_EXPIRES_IN` regex), UUID validated request `correlationId` middleware, typed domain error hierarchy and Express error handler (`400`/`401`/`403`/`404`/`409`/`422`/`503`/`500`), and Clean Architecture `auth` feature (`POST /api/v1/auth/register` with transactional default preferences and `P2002` conflict mapping, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` with PostgreSQL lookup, Bearer auth and `requireRole` middleware), satisfies **AC-1**, **AC-2**, **AC-8**.
3. **API direct send and users vertical slice**: Assert RabbitMQ delivery topology on connect and reconnect in `apps/api`, and build Clean Architecture `users` (`GET /api/v1/users`, admin only, sorted by `displayName ASC, email ASC`) and `notifications` (`POST /api/v1/notifications/direct`, admin only) features with recipient preference resolution, trimmed `email` fallback, sequential confirmed RabbitMQ publish, and `503` partial failure marking when broker publish fails, satisfies **AC-2**, **AC-3**, **AC-4**, **AC-8**.
4. **Worker consumer and simulated delivery adapter**: Add Zod startup env validation (`SIMULATED_DELIVERY_DELAY_MS`) and Clean Architecture `delivery` consumer in `apps/worker` asserting topology and starting consumption via `BrokerClient.onConnect` (`prefetch: 10`), validating messages, executing atomic `queued` -> `processing` claims via `updateManyAndReturn`, running the simulated channel adapter, and transactionally recording `delivery_attempts` plus `sent` or `failed` transitions (`nack` with requeue on transient DB errors), satisfies **AC-5**, **AC-8**.
5. **API delivery read endpoints and OpenAPI registration**: Build Clean Architecture `deliveries` read slice (`GET /api/v1/deliveries` with microsecond accurate keyset cursor pagination, `GET /api/v1/deliveries/:id` with parent notification summary, `GET /api/v1/deliveries/:id/attempts` with role scoping) and register every Slice 1 route, schema, and Bearer security scheme in `apps/api/src/openapi.ts`, satisfies **AC-2**, **AC-6**, **AC-8**.
6. **Companion web app auth and direct notification loop**: Move `ToastProvider` above `AuthShellProvider` in `apps/web/src/App.tsx`, replace Spec 0003 preview auth with real JWT `AuthShellProvider` (`localStorage` key `notifyeer-token`, `/auth/me` hydration, route guards for `/login`, `/users`, and `/design`, sidebar Sign out button, and `401` auto sign out excluding `/auth/login` and `/auth/register`), build a typed API client, wire `/login` (Sign in and Register tabs), wire Overview (`/`) with admin only Quick Send form and Recent Deliveries table (`limit: 10`, immediate plus 500ms refetch), and wire `/logs` with cursor pagination (`Load more`), manual Refresh, and the right side delivery detail drawer, satisfies **AC-7**.
7. **Automated tests and full workspace verification**: Add Vitest unit tests for API and worker domain and application logic (channel resolution, fallback, auth rules, worker claim idempotency), integration tests against real PostgreSQL and RabbitMQ covering the full direct send to worker loop and broker failure handling, and React Testing Library tests for `/login`, Overview quick send, and `/logs` drawer in `apps/web`; verify `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `pnpm test`, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-5**, **AC-6**, **AC-7**, **AC-8**.

## Consequences

**Positive**:
- Proves the entire API, PostgreSQL, RabbitMQ, worker, and React loop early in Slice 1, reducing integration risk for all remaining slices.
- Declaring `x-max-priority: 10` on `notifyeer.deliveries` now prevents a breaking queue delete and recreate step in Slice 3.
- Carrying only `deliveryId` in RabbitMQ keeps PostgreSQL as the single source of truth and makes worker redeliveries safe via atomic conditional updates.
- Zero database migrations keep Slice 1 fast and validate Spec 0002's schema design under real traffic.

**Negative / tradeoffs**:
- Storing JWTs in `localStorage` is vulnerable to cross site scripting (XSS) if unsafe HTML is ever rendered; acceptable for this local learning console because React escapes output by default and Slice 7 requires `Authorization: Bearer` headers for `@microsoft/fetch-event-source`, though a production internet facing app would pair short lived tokens with HttpOnly refresh cookies.
- Stateless 24 hour JWTs cannot be revoked server side before expiry (sign out clears client storage only, and role changes take effect after token expiry or re-login).
- If the worker process crashes after claiming a delivery (`queued` -> `processing`) and before committing the completion transaction, that row remains in `processing` until a future recovery sweep (Slice 6) reclaims stale `processingStartedAt` rows.
- Updating `AuthShellContext` from Spec 0003's dev preview default to real JWT auth requires updating existing `apps/web` shell tests to pass an authenticated test context value.
- Falling back to `email` when all channels are disabled guarantees delivery in Slice 1, which Slice 4 will revisit when users intentionally opt out of all channels.

**Neutral**:
- `.env.example` and local `.env` gain `JWT_SECRET`, `JWT_EXPIRES_IN`, and `SIMULATED_DELIVERY_DELAY_MS`; `compose.yaml` sets `SIMULATED_DELIVERY_DELAY_MS=150` for the dev worker container.
- Existing `apps/api` and `apps/worker` folders transition from single file scaffolds into Clean Architecture feature folders (`domain`, `application`, `infrastructure`, `presentation`).

## Follow-up

- [ ] When Slice 4 adds user channel preference management, decide whether disabling all channels should suppress delivery (returning `422` or `skipped`) instead of Slice 1's `email` fallback.
- [ ] When Slice 6 adds retries and dead letter queues, extend the worker's `processing` -> `failed` branch to schedule delayed retry queues up to `maxAttempts` before moving to `dead_letter`.
- [ ] Consider adding a small in memory rate limiter on `POST /api/v1/auth/login` and `POST /api/v1/auth/register` if Notifyeer is ever deployed outside a local learning environment.
