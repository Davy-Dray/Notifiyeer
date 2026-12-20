# 0004. Direct notification loop: decision record

## Context

Specs 0001 through 0003 established Notifyeer's TypeScript monorepo, PostgreSQL schema (eight tables already migrated and seeded), and companion web app shell. However, none of the vertical runtime behavior exists yet: `apps/api` serves only `/health` and `/docs`, `apps/worker` connects to RabbitMQ without consuming anything, and `apps/web` runs on a hardcoded dev preview auth context with placeholder views.

Slice 1 (`Direct notification loop`) is the first Tracer Bullet slice across all four workspaces (`packages/shared`, `apps/api`, `apps/worker`, `apps/web`). Its job is to prove the full path from authenticated HTTP request through PostgreSQL and RabbitMQ to background worker execution and web UI inspection, while establishing durable patterns for authentication, authorization, broker topology, idempotency, and pagination that Slices 2 through 7 can extend without rewrites.

The main forces shaping this design are:
- **Zero wasted rework across upcoming slices**: RabbitMQ queue properties (like `x-max-priority`) cannot be altered in place once declared, and `apps/web` needs `Authorization: Bearer` headers in Slice 7 for authenticated Server Sent Events.
- **Strict Clean Architecture and browser safety**: `packages/shared` root exports must remain browser safe, domain logic must have zero framework or ORM imports, and `passwordHash` must never leave the API.
- **Learning clarity over unnecessary infrastructure**: Notifyeer is a local learning environment running in Docker Compose, so operational simplicity (no extra token store, no outbox daemon in Slice 1) matters as much as clean failure handling.

## Options considered

### Option 1: Thin end to end vertical slice with stateless HS256 JWT auth, zero schema migrations, priority ready RabbitMQ `deliveryId` dispatch, and atomic worker claim idempotency

Use `jose` HS256 access tokens (24 hour expiry, stored in `localStorage`) with `bcryptjs` password hashing, admin only send and user list endpoints, role scoped cursor paginated delivery reads, recipient channel preference resolution with `email` fallback, a durable `x-max-priority: 10` RabbitMQ queue carrying `{ deliveryId, correlationId }`, and atomic `queued` -> `processing` worker claims.

**Pros**:
- Zero database migrations required; validates Spec 0002's schema immediately.
- Queue topology is forward compatible with Slice 3 priority queuing and Slice 6 retries without deleting and recreating queues.
- Passing `deliveryId` only keeps PostgreSQL authoritative and prevents stale payload drift.
- Cursor pagination and flat `DeliveryDto` rows keep list queries fast and consistent with Spec 0002.

**Cons**:
- Stateless JWTs in `localStorage` cannot be revoked server side and rely on React's default XSS protection.
- If the API process crashes between committing to PostgreSQL and publishing to RabbitMQ (before error handling runs), a `queued` row could still be stranded without a transactional outbox.

### Option 2: Minimal skeleton with seeded login only, plain RabbitMQ queue, and hardcoded email channel

Skip self registration, ignore `user_channel_preferences` in Slice 1, declare a plain RabbitMQ queue without `x-max-priority`, and embed the full notification payload in queue messages.

**Pros**:
- Slightly fewer lines of code in Slice 1.
- Avoids writing preference resolution logic until Slice 4.

**Cons**:
- Forces a destructive queue deletion and recreation in Slice 3 to add `x-max-priority`.
- Embedding full payloads in RabbitMQ creates two sources of truth and invites stale data when retries and quiet hours arrive in Slices 5 and 6.
- Leaves self registration and preference reading untested until later slices.

### Option 3: Full production session and transactional outbox architecture up front

Add a `refresh_tokens` table with rotating HttpOnly cookies, an `outbox_events` table polled by a background relay worker, and an idempotency key table on `notifications` before sending the first message.

**Pros**:
- Stronger browser token security (HttpOnly cookies) with server side session revocation.
- Eliminates the crash window between PostgreSQL commit and RabbitMQ publish.

**Cons**:
- Adds two new database migrations, a polling relay loop, and cookie plus CSRF complexity before the basic notification pipe even runs.
- Conflicts with Notifyeer's Tracer Bullet approach and complicates Slice 7's `Authorization: Bearer` SSE client design.

## Rationale

Option 1 directly fits Notifyeer's Tracer Bullet build approach and learning goals. Declaring `notifyeer.deliveries` with `x-max-priority: 10` now costs one extra argument in `assertQueue` and avoids breaking RabbitMQ topology changes in Slice 3 (while Slice 6 retries and dead letter routing will use RabbitMQ policies or explicit worker publishing to retry and DLQ queues, since queue arguments are immutable after creation). Passing only `deliveryId` and `correlationId` over RabbitMQ lets PostgreSQL act as the single source of truth while giving the worker a clean, single query atomic claim (`WHERE id = $1 AND status = 'queued'`) to guarantee idempotency on redelivery.

Handling RabbitMQ publish failures by marking created `deliveries` as `failed` with `lastError` and returning `503 Service Unavailable` gives immediate, honest failure visibility without the overhead of a transactional outbox table in Slice 1. Reading `user_channel_preferences` now (with an `email` fallback when no deliverable channel is enabled) exercises the real Spec 0002 data model while guaranteeing every direct send produces a visible delivery.

Keeping authentication stateless with `jose` HS256 JWTs in `localStorage` matches Spec 0001's architecture decision and aligns cleanly with Slice 7's `@microsoft/fetch-event-source` bearer header streaming. Restricting `GET /api/v1/users` and `POST /api/v1/notifications/direct` to `admin` callers while scoping delivery reads to `delivery.userId` for `member` callers establishes clear role boundaries from the first vertical slice.
