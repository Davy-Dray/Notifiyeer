# 0001. Notifyeer stack and architecture

**Date**: 2026-12-17
**Status**: Accepted

## Summary

Notifyeer will run as a single TypeScript workspace repository containing an Express API, a separate RabbitMQ background worker, a shared types package, a shared database package, and a React companion web app. Data lives in PostgreSQL accessed through Prisma 6, emails send through Nodemailer (catching safely in local Mailpit by default and switching to real SMTP via environment variables), and live delivery status updates stream to the browser over authenticated Server Sent Events (a simple one way HTTP event stream). Every service runs together inside Docker Compose on `node:22-slim` so one command boots the whole learning environment consistently.

## Decision

**Chosen option**: Option 1: Full TypeScript workspace with Express, Prisma ORM, PostgreSQL, RabbitMQ, React with Vite, and full Docker Compose.

Use one native ESM TypeScript codebase managed with pnpm workspaces (`apps/api`, `apps/worker`, `apps/web`, `packages/shared`, and `packages/db`), PostgreSQL 16 with Prisma 6 for durable storage, stock `rabbitmq:4-management` with `amqplib` for priority queuing and delivery events, Nodemailer with Mailpit for email delivery, and Docker Compose (`node:22-slim`) to run every infrastructure and application container together (basis: `docs/scope/scope.md`, layered monolith with a separate worker process, AMQP 0 9 1 priority queues and dead letter exchanges).

**Implementation skills**: `prisma-orm-setup` (`prisma/skills`, `.agents/skills/prisma-orm-setup/`) · `prisma-client-api` (`prisma/skills`, `.agents/skills/prisma-client-api/`) · `prisma-cli` (`prisma/skills`, `.agents/skills/prisma-cli/`) · `docker-compose-patterns` (`docker/skills`, `.agents/skills/docker-compose-patterns/`) · `docker-build-strategies` (`docker/skills`, `.agents/skills/docker-build-strategies/`)

## Proposed stack

| Layer | Choice | Reason |
|---|---|---|
| Architecture pattern | Layered API plus separate worker process and SPA web client | Keeps domain logic easy to trace while giving real hands on experience with asynchronous broker messaging. |
| Language & runtime | TypeScript (native ESM `"type": "module"`, `moduleResolution: "bundler"`) on Node.js 22 LTS with `tsx` | One module format across API, worker, shared packages, and Vite web app, compatible with `jose` and fast dev reloads. |
| Repo layout & package manager | `pnpm` workspaces (`apps/api`, `apps/worker`, `apps/web`, `packages/shared`, `packages/db`) | Keeps database schema and `PrismaClient` in `packages/db` (shared by `api` and `worker`) while keeping `packages/shared` browser safe for `web`. |
| HTTP API | Express 5 under `/api/v1` | Familiar Node framework with native async error handling; versioned `/api/v1` prefix keeps routes clean alongside `/health` and `/docs`. |
| Validation & API contract | Zod v3 in `packages/shared` plus `@asteasolutions/zod-to-openapi` and `swagger-ui-express` | Runtime request validation, shared TypeScript types across all packages, and a compatible interactive OpenAPI browser UI. |
| Primary DB & ORM | PostgreSQL 16 with Prisma 6 in `packages/db` | Relational ACID guarantees with stable Prisma 6 `DATABASE_URL` migrations and a single generated `PrismaClient` imported by both `api` and `worker`. |
| Message broker & queue | Stock `rabbitmq:4-management` with `amqplib` wrapped in `packages/shared` | Teaches real AMQP exchanges, native priority queues (`x-max-priority`), per delay TTL plus dead letter retry queues, and a Postgres release loop for quiet hours without a custom broker build. |
| Live log streaming | Server Sent Events (SSE) from Express fed by a RabbitMQ fanout exchange, consumed via `@microsoft/fetch-event-source` | Worker publishes delivery state transitions to RabbitMQ and the React app authenticates the stream with a standard `Authorization: Bearer` header instead of URL tokens. |
| Authentication | Email and password (`bcryptjs`) with JWT bearer tokens (`jose`) | One clean token flow shared by both the React web app and direct API callers, avoiding native C++ build issues inside Docker. |
| Email transport | Nodemailer over SMTP (Mailpit container locally, env switchable to real SMTP) | Safe local inbox inspection out of the box and real email delivery when real SMTP credentials are supplied. |
| Companion web app | React with Vite and React Router, using Vite dev proxy (`/api` to `http://api:4000`) | Fast single page app on one browser origin, avoiding CORS and SSE friction in local Docker development. |
| Logging & health | Pino structured JSON logging (`pino-pretty` in dev) plus readiness `/health` on `api` (`4000`) and `worker` (`4001`) | Correlates a notification ID across API and worker logs and verifies live PostgreSQL and RabbitMQ connectivity (`200` or `503`). |
| Local dev & orchestration | All six services in Docker Compose (`node:22-slim`, `service_healthy` startup order, isolated `node_modules` volumes) | One command boots `postgres` (`5432`), `rabbitmq` (`5672` / `15672`), `mailpit` (`1025` / `8025`), `api` (`4000`), `worker` (`4001`), and `web` (`5173`) cleanly on any machine. |

**Core environment variables**: `DATABASE_URL`, `RABBITMQ_URL`, `JWT_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `API_PORT` (`4000`), `WORKER_HEALTH_PORT` (`4001`), `WEB_PORT` (`5173`).

## Consequences

**Positive**:
- One language (TypeScript) and shared Zod contracts eliminate type drift between the API, worker, and companion web app.
- RabbitMQ with `amqplib` exposes real broker mechanics (exchanges, priority queues, acknowledgments, and dead letter exchanges) instead of hiding them behind a high level abstraction.
- Running all six services in Docker Compose gives a repeatable single command local boot with built in RabbitMQ and Mailpit inspection UIs.
- Nodemailer lets you test safely against local Mailpit during early slices and flip to a real SMTP provider in Slice 4 with environment variables alone.

**Negative / tradeoffs**:
- Running Node dev servers (`api`, `worker`, `web`) inside Docker Compose with bind mounts has slower file watch reload and higher memory use on macOS than running Node natively.
- Express requires manual middleware wiring for validation, OpenAPI generation, CORS, and structured request logging compared to a batteries included framework.
- Prisma hides raw SQL behind its generated client and requires running `prisma generate` inside the container workflow whenever the schema changes.
- RabbitMQ adds broker topology setup and connection recovery code that a simpler database backed queue would avoid.

**Neutral**:
- Because the API and worker run as separate containers, real time log updates depend on a dedicated RabbitMQ fanout event exchange bridging worker state changes back to Express SSE clients.
- Guardrails that later slices must enforce on this stack: set bounded `amqplib` channel `prefetch` so worker memory buffering does not defeat `x-max-priority` ordering, attach explicit `error` and `close` handlers on RabbitMQ connections and channels so broker restarts do not crash Node, and use publisher confirms plus idempotent delivery updates when writing to PostgreSQL and RabbitMQ together.
- Later specs (`0002` Data model, `0003` Design system and UI foundation, and the Slice specs) will define concrete database tables, RabbitMQ queue topologies, and UI styling on top of this stack.

## Follow-up

- [ ] `prisma-orm-setup`, `prisma-client-api`, and `prisma-cli` conventions not yet in root `AGENTS.md` `## Rules`; these apply across backend data access and belong at root level (capture during `/audit`).
- [ ] `docker-compose-patterns` and `docker-build-strategies` conventions not yet in root `AGENTS.md` `## Rules`; these govern the local stack for the whole repo and belong at root level (capture during `/audit`).
- [ ] Optional MCP servers selected for local setup in your MCP client config: `@modelcontextprotocol/server-postgres` (live PostgreSQL schema inspection), `ckreiling/mcp-server-docker` (Docker Compose management), and `rabbitmq-mcp` (RabbitMQ queue and exchange inspection).

## Rationale

Reasoning, options considered, and references: see [rationale.md](rationale.md).
