# Verify: 0002 Notifyeer core data model

Run these checks against the live Docker Compose stack (`postgres` healthy) after `/develop data model` completes. Run Prisma commands inside the `api` container (`docker compose exec api pnpm --filter @notifyeer/db ...`) or from the host with `DATABASE_URL` pointing at `localhost:5433`.

## 1. Migration and schema shape (AC-1, AC-2, AC-3)

1. Reset or boot a clean PostgreSQL 16 database and run `pnpm --filter @notifyeer/db migrate:deploy`.
2. Inspect tables and enums in PostgreSQL (`psql` inside the `postgres` container):
   - Confirm all eight `snake_case` tables exist: `users`, `user_channel_preferences`, `user_quiet_hours`, `subjects`, `subscriptions`, `notifications`, `deliveries`, `delivery_attempts`.
   - Confirm all five enums exist: `user_role`, `notification_channel`, `notification_priority`, `delivery_status`, `delivery_attempt_status`.
   - Confirm `UUID` primary keys on every table, `TEXT` address columns on `user_channel_preferences` and `deliveries`, and `processing_started_at` on `deliveries`.
   - Confirm indexes exist: `subscriptions(subject_id)`, `deliveries(status, held_until)`, `deliveries(created_at DESC)`, `deliveries(user_id, created_at DESC)`, `deliveries(status, channel, priority, created_at DESC)`, `delivery_attempts(delivery_id, attempted_at DESC)`.

## 2. Constraint enforcement (AC-2)

1. Verify all seven unique constraints reject duplicates in PostgreSQL: `users.email`, `subjects.slug`, `user_channel_preferences(user_id, channel)`, `user_quiet_hours.user_id`, `subscriptions(user_id, subject_id)`, `deliveries(notification_id, user_id, channel)`, and `delivery_attempts(delivery_id, attempt_number)`.
2. Verify deleting a `subjects` row referenced by a `notifications` row is rejected (`ON DELETE RESTRICT`).

## 3. Idempotent seed script (AC-4)

1. Run `pnpm --filter @notifyeer/db seed`.
2. Run `pnpm --filter @notifyeer/db seed` a second time.
3. Confirm both runs exit `0` with identical row counts and populated admin (`admin@notifyeer.local`), members (`alice@notifyeer.local`, `bob@notifyeer.local`), subjects (`billing-alerts`, `system-updates`), subscriptions, all three channel preferences per user, and overnight quiet hours (`22:00` to `07:00`, `America/New_York`).

## 4. Shared contracts and build integrity (AC-5, AC-6)

1. Run `pnpm db:generate`, `pnpm typecheck`, and `pnpm build`.
2. Confirm `packages/shared/src/index.ts` exports all five Zod v3 enum schemas, format validators (`QuietHoursTimeSchema`, `IanaTimezoneSchema`, `SubjectSlugSchema`), and all eight flat entity DTO schemas (including `SubscriptionDtoSchema`) with ISO 8601 timestamps, no `passwordHash` field, and zero imports from `@notifyeer/db` or `@prisma/client`.
3. Confirm `packages/db/src/index.ts` exports `prisma`, `checkDatabaseHealth`, `PrismaClient`, `Prisma`, and generated model types, and `apps/web` builds cleanly with Vite and zero Node or Prisma modules.

## Commands (added by /develop, 2026-12-19)

- [ ] `docker compose exec -T postgres psql -U notifyeer -d notifyeer -c "\dt" -c "\dT"` -> lists all 8 `snake_case` tables and all 5 PostgreSQL enums -> AC-1
- [ ] `docker compose exec -T postgres psql -U notifyeer -d notifyeer -c "SELECT tablename, indexname FROM pg_indexes WHERE schemaname = 'public' AND indexdef LIKE '%UNIQUE%' ORDER BY tablename, indexname;"` -> confirms all 7 non primary key unique indexes exist -> AC-2
- [ ] `docker compose exec -T postgres psql -U notifyeer -d notifyeer -c "SELECT conname, confdeltype FROM pg_constraint WHERE conname = 'notifications_subject_id_fkey';"` -> returns `confdeltype = r` (`ON DELETE RESTRICT`) -> AC-2
- [ ] `docker compose exec -T postgres psql -U notifyeer -d notifyeer -c "\d deliveries" -c "\d delivery_attempts" -c "\d subscriptions"` -> confirms composite indexes `(subject_id)`, `(status, held_until)`, `(created_at DESC)`, `(user_id, created_at DESC)`, `(status, channel, priority, created_at DESC)`, and `(delivery_id, attempted_at DESC)` exist -> AC-3
- [ ] `docker compose exec -T api pnpm --filter @notifyeer/db seed && docker compose exec -T api pnpm --filter @notifyeer/db seed` -> both runs exit `0` with identical counts (3 users, 9 channel preferences, 2 subjects, 3 subscriptions, 1 quiet hours window) -> AC-4
- [ ] `docker compose exec -T -e NODE_ENV=production api pnpm --filter @notifyeer/db seed` -> exits non zero and refuses to run in production -> AC-4
- [ ] `pnpm db:generate && pnpm typecheck && pnpm build && pnpm lint` -> all workspace packages typecheck, lint, and build cleanly including `apps/web` with zero `@prisma/client` or Node imports -> AC-5, AC-6

## Value sourcing checks

- [ ] Default channel preferences on registration or seed: each seeded user has 3 `user_channel_preferences` rows (`email` enabled with `address = null`, `sms` disabled, `push` disabled) -> AC-4
- [ ] Destination address resolution: `user_channel_preferences.address` and `deliveries.recipient_address` accept arbitrary `TEXT` length (email override, E.164 phone, or push token) -> AC-1, AC-5
- [ ] Quiet hours format and timezone validation: `QuietHoursTimeSchema` accepts `22:00` and `07:00` and rejects `24:00`; `IanaTimezoneSchema` accepts `America/New_York` and rejects `Not/A_Zone` -> AC-5
- [ ] Subject slug validation: `SubjectSlugSchema` accepts `billing-alerts` and rejects `Billing_Alerts` -> AC-5
- [ ] DTO safety: `UserDtoSchema` strips or rejects `passwordHash` and all 8 DTO schemas validate ISO 8601 datetime strings and `.nullable()` fields -> AC-5

## Acceptance-criteria coverage

- AC-1: covered by schema and enum `psql` inspection and initial migration `20261219082330_init_core_data_model`
- AC-2: covered by unique index inspection and `notifications_subject_id_fkey` `RESTRICT` check
- AC-3: covered by `\d deliveries`, `\d delivery_attempts`, and `\d subscriptions` index checks
- AC-4: covered by double seed idempotency run, row count verification, and `NODE_ENV=production` guard check
- AC-5: covered by `@notifyeer/shared` Zod v3 enum, format validator, and flat DTO schema checks
- AC-6: covered by `pnpm db:generate`, `@notifyeer/db` re-exports, `pnpm typecheck`, and `pnpm build` (including `apps/web` Vite bundle)
