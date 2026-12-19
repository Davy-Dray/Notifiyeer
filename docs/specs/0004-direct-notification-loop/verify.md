# 0004. Direct notification loop: verification plan

Run these checks against a booted local stack (`docker compose up -d` with PostgreSQL seeded via `pnpm --filter @notifyeer/db seed`) to verify every acceptance criterion in [index.md](index.md).

## Automated checks

1. Run `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `pnpm test`. All four commands must exit `0` (**AC-8**).
2. Confirm `apps/web` production build contains zero imports from `@notifyeer/db`, `@prisma/client`, `@notifyeer/shared/amqp`, or `@notifyeer/shared/logger` (**AC-8**).

## API and worker end to end checks

1. **Auth and self registration (`AC-1`)**:
   - `POST /api/v1/auth/register` with a new email, password (8+ chars), and display name returns `201 Created` with `{ token, user }` where `user.role === "member"` and `passwordHash` is absent.
   - Verify in PostgreSQL that the new user has 3 `user_channel_preferences` rows (`email` enabled with their email, `sms` and `push` disabled).
   - `POST /api/v1/auth/login` with seeded `admin@notifyeer.local` and `Password123!` returns `200 OK` with `{ token, user }`; wrong password or unknown email returns identical `401 Unauthorized`.
   - `GET /api/v1/auth/me` with `Authorization: Bearer <token>` returns `200 OK`; missing or malformed token returns `401 Unauthorized`.

2. **Role based authorization (`AC-2`)**:
   - As `member`, `GET /api/v1/users` and `POST /api/v1/notifications/direct` return `403 Forbidden`.
   - As `member`, `GET /api/v1/deliveries` returns only deliveries belonging to that member, and requesting another user's `GET /api/v1/deliveries/:id` or `/attempts` returns `403 Forbidden`.

3. **Direct send, channel resolution, and worker delivery (`AC-3`, `AC-5`, `AC-6`)**:
   - As `admin`, `POST /api/v1/notifications/direct` targeting `alice@notifyeer.local` returns `202 Accepted` with `notification` and `deliveries`.
   - Within 2 seconds, `GET /api/v1/deliveries/:id` shows `status: "sent"`, `attemptCount: 1`, `sentAt` populated, and parent `notification` summary.
   - `GET /api/v1/deliveries/:id/attempts` returns 1 attempt with `status: "succeeded"`, structured `providerResponse`, and numeric `durationMs`.
   - `GET /api/v1/deliveries?limit=1` returns 1 flat `DeliveryDto` item and a non null `nextCursor` when more rows exist; passing `cursor=<nextCursor>` returns the next page without duplicates.
   - Visit `http://localhost:4000/docs` and confirm all Slice 1 endpoints and Bearer auth appear in Swagger UI.

4. **Broker publish failure (`AC-4`)**:
   - Covered by automated integration test simulating disconnected or failing broker publish: created deliveries are marked `failed` with `lastError` and the API returns `503 Service Unavailable`.

## Companion web app checks (`AC-7`)

1. Open `http://localhost:5173` in a fresh browser session; confirm redirect to `/login`.
2. Sign in as `admin@notifyeer.local` (`Password123!`); confirm Overview (`/`) renders Stack Readiness, Send Direct Notification form with seeded recipients, and Recent Deliveries.
3. Submit a direct notification to `bob@notifyeer.local`; confirm success toast and new delivery row.
4. Navigate to `/logs`, click Refresh, confirm delivery shows `sent`, click the row to open the right side detail drawer, and confirm notification body and attempt log render cleanly.
5. Sign out and sign in as `alice@notifyeer.local`; confirm the Send Direct Notification form and `/users` admin link are hidden or inaccessible and `/logs` shows only Alice's deliveries.

---

# Verify: direct notification loop · spec 0004 · updated 2026-12-19

_Steps derived from spec 0004 acceptance criteria and Value sourcing table. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [ ] Visit `/` unauthenticated -> redirects to `/login` with Sign in and Register tabs -> AC-7
- [ ] Register a new user with mixed case email and extra spaces -> returns `201`, stores normalized lowercase email, assigns `role: "member"`, and creates 3 default channel preferences (`email` enabled) -> AC-1
- [ ] Sign in as `admin@notifyeer.local` -> Overview `/` shows Stack Readiness, Send Direct Notification form (recipient list sorted by `displayName, email`), and Recent Deliveries (`limit: 10`) -> AC-2, AC-7
- [ ] Send direct notification from Overview `/` -> toast shows queued count, form resets, and Recent Deliveries updates to `sent` after worker completes -> AC-3, AC-5, AC-7
- [ ] Open `/logs`, click `Inspect` on a delivery -> right side drawer loads `GET /api/v1/deliveries/:id` and `GET /api/v1/deliveries/:id/attempts` in parallel showing notification title, body, `providerResponse` JSON, and `durationMs` -> AC-5, AC-6, AC-7
- [ ] Sign out from sidebar footer and sign in as `alice@notifyeer.local` -> Send card and `/users` sidebar link are hidden, direct navigation to `/users` redirects to `/`, and `/logs` shows only Alice's deliveries -> AC-2, AC-7

## Commands

- [ ] `pnpm lint && pnpm typecheck && pnpm build` -> all exit `0` with zero warnings -> AC-8
- [ ] `pnpm test` (with Docker Compose PostgreSQL and RabbitMQ running and `DATABASE_URL` set) -> all unit, integration, and component suites pass -> AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- [ ] `POST /api/v1/notifications/direct` with non UUID `x-request-id: req-123` -> API generates a valid UUID `correlationId` so worker processes cleanly instead of rejecting -> AC-3, AC-5
- [ ] `POST /api/v1/notifications/direct` to recipient with all channels disabled or blank `email` address -> falls back to `email` using `user.email` -> AC-3
- [ ] `GET /api/v1/deliveries?limit=1` across two deliveries created in the same millisecond -> microsecond `nextCursor` returns the second row without skipping -> AC-6
- [ ] `GET /api/v1/auth/me` after deleting user row from PostgreSQL -> returns `401 Unauthorized` -> AC-1

## Acceptance-criteria coverage

- AC-1 covered by Register, Login, `/auth/me`, and `pnpm test` · AC-2 covered by role guards and member `/users` redirect · AC-3 covered by direct send, channel fallback, and `correlationId` check · AC-4 covered by integration test broker disconnect `503` · AC-5 covered by worker delivery and idempotency tests · AC-6 covered by microsecond cursor pagination and `/docs` · AC-7 covered by `/login`, `/`, and `/logs` drawer flows · AC-8 covered by `pnpm lint && pnpm typecheck && pnpm build && pnpm test`
