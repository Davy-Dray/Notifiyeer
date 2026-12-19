# 0002. Notifyeer core data model

**Date**: 2026-12-18
**Status**: In Progress

## Summary

Notifyeer stores its core domain in eight relational PostgreSQL tables managed by Prisma 6 in `packages/db`, paired with browser safe Zod v3 enum and contract schemas in `packages/shared`. Splitting parent notifications from per recipient deliveries and individual retry attempts lets every planned slice (direct sends, broadcast fanout, priority queuing, multi channel routing, quiet hours, automatic retries, and live delivery logs) build on one schema without breaking migrations. Every table uses native PostgreSQL UUID primary keys and `snake_case` SQL names mapped cleanly to `camelCase` TypeScript fields.

## Requirements

**User stories**:
- As an admin, I want user accounts, roles, and subjects stored cleanly in PostgreSQL so that I can manage topics and inspect every delivery across the system.
- As a member, I want my subscriptions, per channel preferences, and quiet hours window stored reliably so that notifications reach me on my enabled channels and respect my quiet hours unless they are urgent.
- As a backend developer building slices 1 through 7, I want one coherent Prisma schema, SQL migration, seed script, and shared Zod v3 contracts so that every slice adds behavior without breaking earlier tables.

**Acceptance criteria**:
- **AC-1**: Running `prisma migrate deploy` (or `prisma migrate dev`) against a clean PostgreSQL 16 database applies the initial migration cleanly and creates all eight tables (`users`, `user_channel_preferences`, `user_quiet_hours`, `subjects`, `subscriptions`, `notifications`, `deliveries`, `delivery_attempts`) and all five PostgreSQL enums (`user_role`, `notification_channel`, `notification_priority`, `delivery_status`, `delivery_attempt_status`) with `UUID` primary keys and `snake_case` SQL names.
- **AC-2**: Uniqueness and relational integrity rules are enforced at the database layer: unique `users.email`, unique `subjects.slug`, unique `(user_id, channel)` on `user_channel_preferences`, unique `user_id` on `user_quiet_hours`, unique `(user_id, subject_id)` on `subscriptions`, unique `(notification_id, user_id, channel)` on `deliveries`, unique `(delivery_id, attempt_number)` on `delivery_attempts`, and `ON DELETE RESTRICT` on `notifications.subject_id` so archiving or protecting subjects never orphans broadcast history.
- **AC-3**: Composite indexes exist for the hot query paths across slices 2 through 7: `(subject_id)` on `subscriptions`, `(status, held_until)` on `deliveries` for the quiet hours release scan, `(created_at DESC)` on `deliveries` for unfiltered admin log views, `(user_id, created_at DESC)` on `deliveries` for member history, `(status, channel, priority, created_at DESC)` on `deliveries` for filtered delivery logs, and `(delivery_id, attempted_at DESC)` on `delivery_attempts`.
- **AC-4**: Running the Prisma seed script (`pnpm --filter @notifyeer/db seed`, guarded against `NODE_ENV === "production"`) twice in a row succeeds idempotently (no duplicate errors) and populates deterministic local fixtures: admin `admin@notifyeer.local`, members `alice@notifyeer.local` and `bob@notifyeer.local` (dev password `Password123!` overridable via `SEED_DEFAULT_PASSWORD` hashed with bcrypt cost `10`), all three channel preference rows per user (`email` enabled by default), subjects `billing-alerts` and `system-updates`, sample subscriptions, and an overnight quiet hours window (`22:00` to `07:00`, `America/New_York`).
- **AC-5**: `packages/shared` exports browser safe Zod v3 enum schemas (`UserRoleSchema`, `NotificationChannelSchema`, `NotificationPrioritySchema`, `DeliveryStatusSchema`, `DeliveryAttemptStatusSchema`), format validators (`QuietHoursTimeSchema`, `IanaTimezoneSchema`, `SubjectSlugSchema`), and flat plain DTO schemas for all eight entities (`UserDtoSchema`, `ChannelPreferenceDtoSchema`, `QuietHoursDtoSchema`, `SubjectDtoSchema`, `SubscriptionDtoSchema`, `NotificationDtoSchema`, `DeliveryDtoSchema`, `DeliveryAttemptDtoSchema`) using ISO 8601 datetime strings and `.nullable()` fields (excluding `passwordHash`), with zero imports from `@notifyeer/db` or `@prisma/client`.
- **AC-6**: `packages/db` regenerates `PrismaClient` cleanly (`pnpm db:generate`) and exports the singleton `prisma` client, `checkDatabaseHealth`, `PrismaClient`, the `Prisma` namespace, and generated model types so `apps/api` and `apps/worker` never need a direct `@prisma/client` dependency, while `pnpm typecheck`, `pnpm build`, and `apps/web` bundling pass with zero Node or Prisma leaks into the browser bundle.

## Decision

**Chosen option**: Option 1: Normalized eight table relational schema with separate channel preferences, quiet hours, deliveries, and delivery attempt logs.

Model the core domain in `packages/db/prisma/schema.prisma` using eight normalized tables and five PostgreSQL enums with `UUID` primary keys, `snake_case` SQL mapping (`@@map` and `@map`), per channel `enabled` preferences (delivering to every enabled channel for a recipient), a separate `user_quiet_hours` table with `HH:MM` 24 hour times and IANA timezone strings, snapshot delivery metadata (`channel`, `recipient_address`, `priority`), and an immutable `delivery_attempts` audit log, mirrored by browser safe Zod v3 contracts in `packages/shared`.

**Implementation skills**: `prisma-orm-setup` (`prisma/skills`, `.agents/skills/prisma-orm-setup/`) · `prisma-client-api` (`prisma/skills`, `.agents/skills/prisma-client-api/`) · `prisma-cli` (`prisma/skills`, `.agents/skills/prisma-cli/`)

## Feature design

### Data model sketch

**PostgreSQL enums** (Prisma enum name mapped to `snake_case` PostgreSQL enum):

| Prisma enum | SQL enum (`@@map`) | Values |
|---|---|---|
| `UserRole` | `user_role` | `admin`, `member` |
| `NotificationChannel` | `notification_channel` | `email`, `sms`, `push` |
| `NotificationPriority` | `notification_priority` | `low`, `normal`, `high`, `urgent` |
| `DeliveryStatus` | `delivery_status` | `queued`, `held`, `processing`, `sent`, `failed`, `dead_letter` |
| `DeliveryAttemptStatus` | `delivery_attempt_status` | `succeeded`, `failed` |

**Tables and columns** (all PKs are `@db.Uuid @default(uuid())`; all timestamps are `@db.Timestamptz(6)`):

1. **`User` (`users`)**
   - `id`: `String` (`UUID`, PK)
   - `email`: `String` (`VARCHAR(255)`, required, unique)
   - `passwordHash` (`password_hash`): `String` (`TEXT`, required; bcrypt hash, never serialized in DTOs)
   - `displayName` (`display_name`): `String` (`VARCHAR(120)`, required)
   - `role`: `UserRole` (required, default `member`)
   - `createdAt` (`created_at`): `DateTime` (required, default `now()`)
   - `updatedAt` (`updated_at`): `DateTime` (required, `@updatedAt`)

2. **`UserChannelPreference` (`user_channel_preferences`)**
   - `id`: `String` (`UUID`, PK)
   - `userId` (`user_id`): `String` (`UUID`, required, FK -> `users.id`, `onDelete: Cascade`)
   - `channel`: `NotificationChannel` (required)
   - `enabled`: `Boolean` (required, default `false`)
   - `address`: `String?` (`TEXT`, nullable; override email, E.164 phone for SMS, or push device token/URL; for `email`, null falls back to `users.email`)
   - `createdAt` (`created_at`): `DateTime` (required, default `now()`)
   - `updatedAt` (`updated_at`): `DateTime` (required, `@updatedAt`)
   - Constraints: `@@unique([userId, channel])` (at most three rows per user, so `user_id` lookup is already covered by the unique index)

3. **`UserQuietHours` (`user_quiet_hours`)**
   - `id`: `String` (`UUID`, PK)
   - `userId` (`user_id`): `String` (`UUID`, required, unique, FK -> `users.id`, `onDelete: Cascade`)
   - `enabled`: `Boolean` (required, default `false`)
   - `startTime` (`start_time`): `String` (`VARCHAR(5)`, required; 24 hour `HH:MM`, for example `"22:00"`)
   - `endTime` (`end_time`): `String` (`VARCHAR(5)`, required; 24 hour `HH:MM`, for example `"07:00"`)
   - `timezone`: `String` (`VARCHAR(64)`, required, default `"UTC"`; IANA timezone identifier, for example `"America/New_York"`)
   - `createdAt` (`created_at`): `DateTime` (required, default `now()`)
   - `updatedAt` (`updated_at`): `DateTime` (required, `@updatedAt`)

4. **`Subject` (`subjects`)**
   - `id`: `String` (`UUID`, PK)
   - `slug`: `String` (`VARCHAR(100)`, required, unique; lowercase topic key)
   - `name`: `String` (`VARCHAR(120)`, required)
   - `description`: `String?` (`TEXT`, nullable)
   - `archivedAt` (`archived_at`): `DateTime?` (`TIMESTAMPTZ`, nullable; soft delete timestamp, null means active)
   - `createdAt` (`created_at`): `DateTime` (required, default `now()`)
   - `updatedAt` (`updated_at`): `DateTime` (required, `@updatedAt`)
   - Indexes: `@@index([archivedAt])`

5. **`Subscription` (`subscriptions`)**
   - `id`: `String` (`UUID`, PK)
   - `userId` (`user_id`): `String` (`UUID`, required, FK -> `users.id`, `onDelete: Cascade`)
   - `subjectId` (`subject_id`): `String` (`UUID`, required, FK -> `subjects.id`, `onDelete: Cascade`)
   - `createdAt` (`created_at`): `DateTime` (required, default `now()`)
   - Constraints and indexes: `@@unique([userId, subjectId])`, `@@index([subjectId])`
   - Deletion rule: hard deleted on unsubscribe so resubscribing creates a clean row.

6. **`Notification` (`notifications`)**
   - `id`: `String` (`UUID`, PK)
   - `subjectId` (`subject_id`): `String?` (`UUID`, nullable, FK -> `subjects.id`, `onDelete: Restrict`; null for direct sends, set for subject broadcasts)
   - `createdByUserId` (`created_by_user_id`): `String?` (`UUID`, nullable, FK -> `users.id`, `onDelete: SetNull`)
   - `title`: `String` (`VARCHAR(200)`, required)
   - `body`: `String` (`TEXT`, required)
   - `priority`: `NotificationPriority` (required, default `normal`)
   - `metadata`: `Json?` (`JSONB`, nullable)
   - `createdAt` (`created_at`): `DateTime` (required, default `now()`)
   - Indexes: `@@index([subjectId, createdAt(sort: Desc)])`, `@@index([createdAt(sort: Desc)])`

7. **`Delivery` (`deliveries`)**
   - `id`: `String` (`UUID`, PK)
   - `notificationId` (`notification_id`): `String` (`UUID`, required, FK -> `notifications.id`, `onDelete: Cascade`)
   - `userId` (`user_id`): `String` (`UUID`, required, FK -> `users.id`, `onDelete: Cascade`)
   - `channel`: `NotificationChannel` (required; channel snapshot at delivery creation)
   - `recipientAddress` (`recipient_address`): `String` (`TEXT`, required; resolved email, phone, or push token snapshot)
   - `priority`: `NotificationPriority` (required; denormalized copy of `notifications.priority` for single table log filtering)
   - `status`: `DeliveryStatus` (required, default `queued`)
   - `attemptCount` (`attempt_count`): `Int` (required, default `0`)
   - `maxAttempts` (`max_attempts`): `Int` (required, default `3`)
   - `processingStartedAt` (`processing_started_at`): `DateTime?` (`TIMESTAMPTZ`, nullable; set when worker claims `processing` for crash inspection)
   - `heldUntil` (`held_until`): `DateTime?` (`TIMESTAMPTZ`, nullable; UTC release time when `status = held`)
   - `nextRetryAt` (`next_retry_at`): `DateTime?` (`TIMESTAMPTZ`, nullable; UTC display timestamp for next scheduled retry)
   - `sentAt` (`sent_at`): `DateTime?` (`TIMESTAMPTZ`, nullable)
   - `deadLetteredAt` (`dead_lettered_at`): `DateTime?` (`TIMESTAMPTZ`, nullable)
   - `lastError` (`last_error`): `String?` (`TEXT`, nullable; cleared to null when a retried delivery later succeeds)
   - `createdAt` (`created_at`): `DateTime` (required, default `now()`)
   - `updatedAt` (`updated_at`): `DateTime` (required, `@updatedAt`)
   - Constraints and indexes:
     - `@@unique([notificationId, userId, channel])` (also covers `notification_id` lookups via its leftmost prefix)
     - `@@index([status, heldUntil])`
     - `@@index([createdAt(sort: Desc)])`
     - `@@index([userId, createdAt(sort: Desc)])`
     - `@@index([status, channel, priority, createdAt(sort: Desc)])`

8. **`DeliveryAttempt` (`delivery_attempts`)**
   - `id`: `String` (`UUID`, PK)
   - `deliveryId` (`delivery_id`): `String` (`UUID`, required, FK -> `deliveries.id`, `onDelete: Cascade`)
   - `attemptNumber` (`attempt_number`): `Int` (required; 1 based sequence)
   - `channel`: `NotificationChannel` (required)
   - `status`: `DeliveryAttemptStatus` (required; `succeeded` or `failed`)
   - `errorMessage` (`error_message`): `String?` (`TEXT`, nullable)
   - `providerResponse` (`provider_response`): `Json?` (`JSONB`, nullable; SMTP message ID or simulated receipt)
   - `durationMs` (`duration_ms`): `Int?` (`INT`, nullable)
   - `attemptedAt` (`attempted_at`): `DateTime` (required, default `now()`)
   - Constraints and indexes: `@@unique([deliveryId, attemptNumber])`, `@@index([deliveryId, attemptedAt(sort: Desc)])`

### State transitions

Delivery status lifecycle (`Delivery.status`):
- `queued` -> `held` (worker detects active quiet hours at dispatch time and priority is not `urgent`; sets `held_until` and leaves `attempt_count` unchanged)
- `held` -> `queued` (quiet hours release loop atomically claims due rows where `status = held` and `held_until <= now()` using a conditional `UPDATE` or `FOR UPDATE SKIP LOCKED`, clears `held_until`, and republishes)
- `queued` -> `processing` (worker atomically claims delivery, increments `attempt_count = attempt_count + 1`, and sets `processing_started_at = now()`)
- `failed` -> `processing` (worker atomically claims scheduled retry, increments `attempt_count = attempt_count + 1`, and sets `processing_started_at = now()`)
- `processing` -> `sent` (in one Prisma `$transaction`: inserts `DeliveryAttempt(succeeded, attempt_number = delivery.attempt_count)`, sets `status = sent`, `sent_at = now()`, `last_error = null`, `next_retry_at = null`, `processing_started_at = null`)
- `processing` -> `failed` (when `attempt_count < max_attempts`, in one Prisma `$transaction`: inserts `DeliveryAttempt(failed, attempt_number = delivery.attempt_count)`, sets `status = failed`, `last_error`, `next_retry_at`, `processing_started_at = null`, then routes to retry delay queue)
- `processing` -> `dead_letter` (when `attempt_count >= max_attempts`, in one Prisma `$transaction`: inserts `DeliveryAttempt(failed, attempt_number = delivery.attempt_count)`, sets `status = dead_letter`, `last_error`, `dead_lettered_at = now()`, `next_retry_at = null`, `processing_started_at = null`)

Terminal states: `sent` and `dead_letter`. Workers ignore duplicate broker messages for deliveries already in `sent`, `dead_letter`, `processing`, or `held`.

### Interface surface

This foundation exposes package contracts in `packages/db` and `packages/shared` rather than HTTP routes (HTTP endpoints are added in Slices 1 through 7):

| Package / Module | Export | Key inputs / shape | Key outputs | Auth / Boundary | Key errors |
|---|---|---|---|---|---|
| `@notifyeer/db` (`packages/db/src/index.ts`) | `prisma`, `checkDatabaseHealth`, `PrismaClient`, `Prisma`, and generated model types | `DATABASE_URL` env var | Connected singleton `PrismaClient`, `Prisma` error classes, and model types | Backend only (`apps/api`, `apps/worker`); never imported in `apps/web` or domain layers | `Prisma.PrismaClientKnownRequestError` (`P2002`, `P2003`, `P2025`) |
| `@notifyeer/db` (`packages/db/prisma/seed.ts`) | CLI seed script (`pnpm --filter @notifyeer/db seed`) | `DATABASE_URL`, optional `SEED_DEFAULT_PASSWORD` | Idempotent sample admin, two members, subjects, subscriptions, preferences, quiet hours | Local development and verification only (exits if `NODE_ENV === "production"`) | Connection failure if PostgreSQL is down |
| `@notifyeer/shared` (`packages/shared/src/index.ts`) | Enum schemas (`UserRoleSchema`, `NotificationChannelSchema`, `NotificationPrioritySchema`, `DeliveryStatusSchema`, `DeliveryAttemptStatusSchema`), format validators (`QuietHoursTimeSchema`, `IanaTimezoneSchema`, `SubjectSlugSchema`), and flat entity DTO schemas below | Runtime payloads or mapped repository rows | Validated plain DTO objects (ISO 8601 `z.string().datetime()` timestamps, `.nullable()` for nullable DB columns, `z.record(z.unknown()).nullable()` for JSON columns, zero `passwordHash`) | Browser safe; imported by `apps/api`, `apps/worker`, and `apps/web` | `ZodError` on invalid enum, malformed `HH:MM`, invalid IANA zone, or missing field |

**Flat entity DTO schemas in `@notifyeer/shared`**:
- `UserDtoSchema`: `id`, `email`, `displayName`, `role`, `createdAt`, `updatedAt` (no `passwordHash`)
- `ChannelPreferenceDtoSchema`: `id`, `userId`, `channel`, `enabled`, `address` (nullable), `createdAt`, `updatedAt`
- `QuietHoursDtoSchema`: `id`, `userId`, `enabled`, `startTime`, `endTime`, `timezone`, `createdAt`, `updatedAt`
- `SubjectDtoSchema`: `id`, `slug`, `name`, `description` (nullable), `archivedAt` (nullable), `createdAt`, `updatedAt`
- `SubscriptionDtoSchema`: `id`, `userId`, `subjectId`, `createdAt`
- `NotificationDtoSchema`: `id`, `subjectId` (nullable), `createdByUserId` (nullable), `title`, `body`, `priority`, `metadata` (`z.record(z.unknown()).nullable()`), `createdAt`
- `DeliveryDtoSchema`: `id`, `notificationId`, `userId`, `channel`, `recipientAddress`, `priority`, `status`, `attemptCount`, `maxAttempts`, `processingStartedAt` (nullable), `heldUntil` (nullable), `nextRetryAt` (nullable), `sentAt` (nullable), `deadLetteredAt` (nullable), `lastError` (nullable), `createdAt`, `updatedAt`
- `DeliveryAttemptDtoSchema`: `id`, `deliveryId`, `attemptNumber`, `channel`, `status`, `errorMessage` (nullable), `providerResponse` (`z.record(z.unknown()).nullable()`), `durationMs` (nullable), `attemptedAt`

### Value sourcing

| Action (across slices 1 to 7) | Value produced or computed | Source |
|---|---|---|
| Register user (Slice 1) | Default channel preference rows | Registration transaction inserts all three `UserChannelPreference` rows (`email` with `enabled: true, address: null`; `sms` and `push` with `enabled: false, address: null`) |
| Resolve destination address (Slices 1 and 4) | `deliveries.recipient_address` | `user_channel_preferences.address` when present; for `email` when null, falls back to `users.email`; SMS and push require a non null `address` before enabling |
| Fanout to user channels (Slices 1, 2, 4) | Parent notification and per channel deliveries | Always insert the parent `notifications` row; query `user_channel_preferences` where `user_id = target` and `enabled = true` and create one delivery per enabled channel; if zero channels are enabled (or a subject has zero subscribers), keep the parent `notifications` row, skip creating deliveries, and log an info event |
| Subscribe or broadcast to subject (Slice 2) | Active subject eligibility | Check `subjects.archived_at IS NULL`; reject subscriptions and broadcasts targeting archived subjects with `409 Conflict` |
| Assign RabbitMQ priority (Slice 3) | AMQP priority integer (`1`, `4`, `7`, `10`) | Mapped deterministically from `notifications.priority` (`low` -> 1, `normal` -> 4, `high` -> 7, `urgent` -> 10) |
| Evaluate quiet hours in worker (Slice 5) | Whether current time is inside quiet hours and UTC `held_until` timestamp | Computed in the worker at dispatch time from `user_quiet_hours` (missing row treated as disabled), using half open `[start_time, end_time)` in IANA `timezone` (validated via `Intl.DateTimeFormat`), resolving DST gaps/overlaps to the first valid UTC instant at or after `end_time`; only `urgent` bypasses (`low`, `normal`, and `high` are held) |
| Filter delivery logs (Slice 7) | Filtered or unfiltered delivery list | Direct indexed query on `deliveries` using `(created_at DESC)` for unfiltered admin logs, `(user_id, created_at DESC)` for member logs, or `(status, channel, priority, created_at DESC)` for filtered logs |
| Inspect retry history (Slices 6 and 7) | Ordered list of attempts with errors and timings | Query `delivery_attempts` by `delivery_id` ordered by `attempt_number ASC` (or `attempted_at DESC`) |

### Key invariants

- Value format and state invariants are enforced in Zod (`@notifyeer/shared`) and application/repository code rather than hand edited SQL `CHECK` constraints, keeping Prisma 6 migrations clean and free of schema drift.
- `users.email` is unique and normalized to lowercase before insert or lookup.
- `user_channel_preferences` has at most one row per `(user_id, channel)`. Enabling `sms` requires an E.164 phone (`^\+[1-9]\d{6,14}$`), enabling `push` requires a non empty string token, and `email` accepts a valid email address or null (falling back to `users.email`).
- `subjects.slug` is unique and matches `^[a-z0-9]+(?:-[a-z0-9]+)*$`. Archived subjects (`archived_at IS NOT NULL`) cannot receive new subscriptions or broadcasts (`409 Conflict`).
- `user_quiet_hours.start_time` and `end_time` match 24 hour `HH:MM` (`00:00` through `23:59`) with `start_time !== end_time`, and `timezone` passes `Intl.DateTimeFormat` validation. Overnight windows (`start_time > end_time`) wrap across midnight in the user's local timezone using half open `[start_time, end_time)`.
- `deliveries` has at most one row per `(notification_id, user_id, channel)`, `attempt_count >= 0`, `max_attempts >= 1`, and `deliveries.priority` always equals its parent `notifications.priority` at creation time.
- `deliveries.held_until` is set whenever `status = held` and cleared when released back to `queued`; `last_error` is cleared to null when a retried delivery later reaches `sent`.
- `delivery_attempts.attempt_number` starts at `1`, matches `deliveries.attempt_count` for that processing claim, and rows in `delivery_attempts` are append only and written in the same Prisma `$transaction` as the `deliveries` status update.
- Subjects with existing notifications cannot be hard deleted (`ON DELETE RESTRICT`); they are retired by setting `subjects.archived_at`.
- Clean Architecture boundary: `domain` and `application` layers never import `@prisma/client` or `@notifyeer/db`; repository adapters map Prisma models to plain DTOs from `@notifyeer/shared`.

### Security model

- Two roles in `UserRole`: `admin` and `member`. Admins manage subjects, can send broadcasts and direct notifications, and can inspect all delivery logs. Members manage only their own subscriptions, channel preferences, and quiet hours, and inspect only their own deliveries.
- `users.password_hash` stores bcrypt hashes (`bcryptjs`) and must never be included in any `@notifyeer/shared` DTO schema or API response.
- Contact fields (`users.email`, `user_channel_preferences.address`, `deliveries.recipient_address`) are personal contact data; access is restricted to the owning user or an `admin` once auth middleware lands in Slice 1.
- Seed credentials in `packages/db/prisma/seed.ts` are strictly for local Docker Compose development and must refuse to run when `NODE_ENV === "production"`.

### Critical test scenarios

- Happy path: applying the Prisma migration on a fresh PostgreSQL 16 container and running the seed script creates all eight tables, five enums, and sample records cleanly, and running the seed script a second time stays idempotent, verifies **AC-1**, **AC-4**.
- Constraint and failure case: attempting to insert duplicate `(user_id, channel)` preferences, duplicate `(notification_id, user_id, channel)` deliveries, duplicate `(delivery_id, attempt_number)` attempts, or hard deleting a subject referenced by a notification fails with PostgreSQL constraint errors (`P2002` / `P2003`), verifies **AC-2**.
- Query index and contract boundary: PostgreSQL `\d` inspection confirms the quiet hours `(status, held_until)` and log filter `(status, channel, priority, created_at DESC)` indexes exist, while `packages/shared` Zod v3 DTOs omit `passwordHash` and `apps/web` builds cleanly with zero `@prisma/client` imports, verifies **AC-3**, **AC-5**, **AC-6**.

## Build plan

Following the project's **Tracer Bullet** approach, land the complete foundational schema in one initial Prisma migration so Slices 1 through 7 can each run vertically end to end without mid stream schema rewrites:

1. Define all five PostgreSQL enums (`UserRole`, `NotificationChannel`, `NotificationPriority`, `DeliveryStatus`, `DeliveryAttemptStatus`) and all eight models (including `processingStartedAt` and `TEXT` address fields) with `UUID` PKs, `snake_case` `@@map` / `@map` names, foreign key cascade/restrict rules, unique constraints, and composite indexes in `packages/db/prisma/schema.prisma`, satisfies **AC-1**, **AC-2**, **AC-3**.
2. Generate and apply the initial Prisma SQL migration (`init_core_data_model`) against the live Docker PostgreSQL 16 container (inside the `api` container via `docker compose exec api ...` or from the host using port `5433`), regenerate `PrismaClient` (`pnpm db:generate`), and re-export `Prisma` and generated model types from `packages/db/src/index.ts`, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-6**.
3. Add browser safe Zod v3 enum schemas, format validators (`QuietHoursTimeSchema`, `IanaTimezoneSchema`, `SubjectSlugSchema`), and all eight flat plain DTO schemas (excluding `passwordHash`) in `packages/shared/src/index.ts`, satisfies **AC-5**.
4. Add `bcryptjs`, `@types/bcryptjs`, and `tsx` to `packages/db/package.json` (rebuilding the Docker dev image so container `node_modules` stays in sync), implement the idempotent local seed script in `packages/db/prisma/seed.ts` (guarded against `NODE_ENV === "production"`), and wire the `seed` script in `packages/db/package.json`, satisfies **AC-4**.
5. Run `pnpm typecheck`, `pnpm build`, and verify migration, all seven unique constraints, `ON DELETE RESTRICT`, indexes, and double seed idempotency against the live PostgreSQL container, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-5**, **AC-6**.

## Consequences

**Positive**:
- Every planned slice (direct notifications, broadcast fanout, priority queuing, multi channel routing, quiet hours, retries, and live log filtering) has a stable database home from day one with zero breaking schema rewrites.
- Storing `channel`, `recipient_address`, and `priority` directly on `deliveries` keeps historical logs accurate even after a user changes their email or channel settings, and keeps Slice 7 filtering fast without multi table joins.
- Separating `delivery_attempts` from `deliveries` preserves complete retry diagnostics (error messages, provider receipts, and latency) without bloating list queries.
- Using `enabled` flags without a single preferred lock lets a user enable one or multiple channels naturally.

**Negative / tradeoffs**:
- Denormalizing `priority` onto `deliveries` duplicates one enum column from `notifications`; application code must always copy `notification.priority` when creating deliveries (mitigated because notification priority is immutable after creation).
- Adding a separate `user_channel_preferences` table and `user_quiet_hours` table requires two extra joins or queries during delivery fanout compared to flat columns on `users`.
- Running the full eight table schema upfront means Slice 1 carries tables (`subjects`, `subscriptions`, `user_quiet_hours`) that stay empty until Slices 2 and 5.
- Skipping a transactional outbox table between PostgreSQL and RabbitMQ means a crash right after committing `Delivery(queued)` and before broker publish could strand a row until manual recovery; accepted for this learning project alongside RabbitMQ publisher confirms and idempotent worker checks.
- Enforcing format invariants (lowercase email, `HH:MM` range, non negative counters) in Zod and application code rather than hand edited SQL `CHECK` constraints means raw SQL bypasses those checks, in exchange for clean Prisma 6 migrations without drift.

**Neutral**:
- Slice 4's scope description currently refers to a single "preferred channel"; with per channel `enabled` flags chosen here, Slice 4 will route notifications to every channel the user has enabled (still sending real email via SMTP/Mailpit and simulating SMS and push).
- Slice 5's scope description mentions holding "normal and low" with urgent bypass; with the four level priority enum chosen here, `low`, `normal`, and `high` are held during quiet hours and only `urgent` bypasses.
- Because Prisma enums map to PostgreSQL enums, adding a new channel or status value in the future requires a lightweight `ALTER TYPE ... ADD VALUE` migration.

## Follow-up

- [ ] When designing Slice 4 (`/architect channel preferences and real email delivery`), align its routing rules with multi channel `enabled` flags (sending to every enabled channel per user) rather than a single preferred channel.
- [ ] When designing Slice 5 (`/architect quiet hours and urgent bypass`), align its bypass rule explicitly so `low`, `normal`, and `high` are held and only `urgent` bypasses.
- [ ] Add database integration tests for all seven unique constraints, `ON DELETE RESTRICT` on subjects, and seed idempotency during `/test data model`.

## Rationale

Reasoning and options considered: see [rationale.md](rationale.md).
