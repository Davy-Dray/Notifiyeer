# 0002. Notifyeer core data model: rationale

## Context

Notifyeer is a learning focused notification system API and companion web app built in seven vertical Tracer Bullet slices on PostgreSQL 16, Prisma 6, RabbitMQ 4, and TypeScript. Every upcoming slice depends on persistent storage: authentication and direct notifications (Slice 1), subject subscriptions and broadcast fanout (Slice 2), priority queuing (Slice 3), channel preferences and real email delivery (Slice 4), quiet hours with urgent bypass (Slice 5), automatic retries with dead letter tracking (Slice 6), and live filtered delivery logs (Slice 7).

The schema must serve two separate Node processes (`apps/api` and `apps/worker`) sharing one `packages/db` Prisma client, while keeping `packages/shared` 100% browser safe for `apps/web` and keeping Clean Architecture domain layers free of ORM imports. Without settling the entity boundaries, uniqueness keys, and status lifecycle upfront, early slices would either bake in single channel or single recipient assumptions that force destructive migrations in Slices 2, 4, 5, and 6, or miss indexes required by the quiet hours release loop and filtered log views.

## Options considered

### Option 1: Normalized eight table relational schema with separate channel preferences, quiet hours, deliveries, and delivery attempt logs

Store accounts (`users`), per channel preferences (`user_channel_preferences`), quiet hours windows (`user_quiet_hours`), topics (`subjects`), subscriptions (`subscriptions`), parent messages (`notifications`), per recipient per channel deliveries (`deliveries`), and append only retry logs (`delivery_attempts`) in eight normalized tables with native PostgreSQL `UUID` primary keys and `snake_case` SQL names.

**Pros**:
- Models broadcast fanout cleanly: one `Notification` fans out to N `Delivery` rows without duplicating message title, body, or metadata.
- Supports multi channel delivery naturally through `(user_id, channel)` preference rows and `(notification_id, user_id, channel)` delivery uniqueness.
- Preserves full retry history in `delivery_attempts` while keeping `deliveries` compact and fast to filter by status, channel, priority, and user.
- Keeps `users` focused on identity and auth while isolating quiet hours and channel preferences into dedicated tables.

**Cons**:
- Requires more tables and joins during fanout than a flat user table.
- Introduces tables in the initial migration (`subjects`, `subscriptions`, `user_quiet_hours`) that remain unused until Slices 2 and 5.

### Option 2: Flat user table with inline preferences, quiet hours, and retry counters

Keep `users` with inline `preferred_channel`, `phone`, `push_token`, `quiet_hours_enabled`, `quiet_hours_start`, `quiet_hours_end`, and `quiet_hours_timezone` columns, and track retries using only `attempt_count` and `last_error` columns on `deliveries` without a separate `delivery_attempts` table.

**Pros**:
- Fewer tables (five instead of eight) and fewer joins when loading a user's routing settings.
- Simpler initial migration and fewer Prisma models to map.

**Cons**:
- Overwrites earlier retry error messages and timings on each retry, losing the per attempt history required by Slice 6.
- Locks the system into a single preferred channel per user, requiring a breaking migration to support enabling multiple channels at once.
- Bloats the `users` table with unrelated concerns (auth, channel contact info, and quiet hours).

### Option 3: JSONB document centric preferences and attempt history

Store user channel preferences and quiet hours as a JSONB `settings` blob on `users`, and store retry attempts as a JSONB array on `deliveries`.

**Pros**:
- Flexible schema that avoids migrations when adding new channel attributes or attempt fields.
- Single row reads for user settings and delivery history.

**Cons**:
- Loses database level uniqueness, type safety, and foreign key constraints on preferences and attempts.
- Makes SQL querying, indexing, and concurrent append updates on retry arrays error prone compared to relational rows.
- Works against Notifyeer's goal of practicing clean relational modeling and SQL migrations with PostgreSQL and Prisma.

## Rationale

Option 1 best fits the forces in Context. Notifyeer's slices explicitly require broadcast fanout, per attempt retry history, quiet hours scheduling, and filtered delivery logs. Option 2 saves three tables on day one but loses per attempt error history and prevents multi channel delivery without a later breaking migration. Option 3 trades away PostgreSQL's relational constraints and clean append only concurrency for schema flexibility this domain does not need.

Two specific design calls strengthen Option 1 for production style reliability:
- **Snapshotting `channel`, `recipient_address`, and `priority` on `deliveries`**: If a user changes their email address or disables SMS tomorrow, historical delivery logs must still show where yesterday's message actually went. Denormalizing `priority` onto `deliveries` also lets Slice 7 filter logs by `(status, channel, priority, created_at DESC)` using one composite index with no join to `notifications`, and since a notification's priority never changes after creation, the copy cannot drift.
- **Using `ON DELETE RESTRICT` on `notifications.subject_id` with `subjects.archived_at` soft delete, while hard deleting `subscriptions`**: Archiving a subject preserves historical broadcast records without breaking foreign keys, whereas hard deleting a subscription row on unsubscribe avoids ghost rows and lets `@@unique([userId, subjectId])` stay simple when a user resubscribes.
- **Keeping format invariants in Zod/application code and skipping a transactional outbox table**: Hand edited SQL `CHECK` constraints create migration drift friction in Prisma 6, and a full outbox relay adds an extra table and poller beyond this learning project's scope. RabbitMQ publisher confirms, atomic Prisma `$transaction` writes for `Delivery` + `DeliveryAttempt`, and `processing_started_at` cover normal failure recovery cleanly.
