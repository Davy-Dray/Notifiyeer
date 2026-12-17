# 0001. Rationale: Notifyeer stack and architecture

## Context

> ⚠️ Premise note: Running all six services (PostgreSQL, RabbitMQ, Mailpit, API, worker, and web app) inside Docker Compose for a solo learning project adds container reload friction and broker setup overhead compared to a single process with a database backed queue. That extra moving surface is accepted intentionally here because learning real broker patterns (priority queues, dead letter exchanges, and worker separation) and reproducible single command Docker boot are core goals of this project.

Notifyeer is a greenfield learning focused notification system API with a small companion web app (`docs/scope/scope.md`). It needs to support direct and topic broadcast notifications, priority queuing, user channel preferences with one real email channel plus simulated SMS and push, quiet hours with urgent bypass, automatic retries with backoff and dead letter handling, authentication, and live delivery status updates.

The project follows a Tracer Bullet delivery approach (thin vertical slices proving the whole pipe end to end before widening any single layer) and a GA workflow rigor tier. Because no source code, package manifests, or conventions exist yet, choosing the foundational stack first prevents rework across all eleven planned features and lets the scaffolded skeleton run before `/audit` records project conventions in `AGENTS.md`.

Key forces shaping the choice are:
- **Learning value**: expose real asynchronous messaging, priority queuing, and channel routing mechanics rather than hiding them behind managed cloud services.
- **Local first simplicity**: run everything locally with zero mandatory paid cloud accounts, while still allowing real email delivery when desired.
- **Type safety across boundaries**: the API, background worker, and web app all share notification payloads, priority enums, and delivery status contracts.

## Options considered

### Option 1: Full TypeScript workspace with Express, Prisma ORM, PostgreSQL, RabbitMQ, React with Vite, and full Docker Compose

One pnpm workspace repository (`apps/api`, `apps/worker`, `apps/web`, `packages/shared`) using Express 5, Prisma ORM on PostgreSQL, `amqplib` on RabbitMQ for priority queuing and live SSE fanout events, Nodemailer with Mailpit, and all services orchestrated in Docker Compose.

**Pros**:
- Single language (TypeScript) across backend, worker, shared Zod schemas, and React frontend.
- RabbitMQ with `amqplib` teaches real AMQP exchanges, priority queues, dead letter routing, and acknowledgments directly.
- Express and Prisma are widely known with huge community ecosystems, and Docker Compose makes local setup reproducible in one command.

**Cons**:
- Running Node dev containers inside Docker Compose has slower hot reload on macOS than running Node natively.
- Express requires more manual wiring for Zod validation, OpenAPI docs, and logging than newer frameworks.
- RabbitMQ plus Prisma client generation adds more moving parts than a Redis or Postgres only stack.

### Option 2: TypeScript workspace with Fastify, Drizzle ORM, PostgreSQL, BullMQ on Redis, React with Vite, and hybrid local dev

A pnpm workspace using Fastify (basis: Fastify docs), Drizzle ORM (basis: Drizzle ORM docs), BullMQ on Redis (basis: BullMQ docs) for built in priority queues and delayed quiet hours jobs, Resend or Mailpit (basis: Resend docs, Mailpit docs) for email, with Docker running only infrastructure while Node runs natively on the host.

**Pros**:
- Fastify bundles structured logging and schema validation out of the box, and BullMQ provides ready made delayed jobs and exponential backoff retries with less boilerplate.
- Running Node natively on the host gives faster TypeScript watch reloads.

**Cons**:
- BullMQ abstracts away lower level broker routing concepts (exchanges, bindings, dead letter exchanges) that you specifically want to practice with RabbitMQ.
- Requires both local Node tooling and Docker to match across machines, rather than one container stack.

### Option 3: Python FastAPI, SQLAlchemy, PostgreSQL, Celery on RabbitMQ, and a separate React with Vite web app

A two language setup where FastAPI handles the HTTP API with built in OpenAPI docs, SQLAlchemy manages PostgreSQL, Celery consumes from RabbitMQ, and a separate TypeScript React app handles the UI.

**Pros**:
- FastAPI generates OpenAPI documentation automatically from Python type hints with minimal boilerplate.
- Celery has mature retry and scheduling primitives on top of RabbitMQ.

**Cons**:
- Splits the codebase across Python and TypeScript, preventing shared validation schemas and types between API, worker, and web app.
- Doubles local toolchain, linting, and container runtime maintenance for a solo learning project.

## Rationale

Option 1 directly matches the learning forces in Context and the choices you confirmed during the stack walk. Using TypeScript across `apps/api`, `apps/worker`, `apps/web`, and `packages/shared` removes the two language split of Option 3 so Zod schemas serve simultaneously as Express request validators, OpenAPI generators, worker payload parsers, and frontend types.

You chose Express, Prisma ORM, RabbitMQ with `amqplib`, and running all services inside Docker Compose over the lighter defaults in Option 2 (Fastify, Drizzle ORM, BullMQ on Redis, and hybrid native Node dev). Those choices are sound for a learning project: Express and Prisma reduce unfamiliar syntax friction while you focus on notification architecture, RabbitMQ with `amqplib` teaches real AMQP mechanics firsthand (basis: AMQP 0 9 1 priority queues and dead letter exchanges), and full Docker Compose gives a single command boot. The tradeoffs you consciously accept are slower container file watch reload on macOS, slightly more Express middleware setup, and manual AMQP topology and reconnect handling.

For the smaller implementation defaults settled in this spec:
- **Express 5 under `/api/v1`** (runner up: Express 4): Express 5 forwards rejected async route handlers to error middleware natively, preventing silent hanging requests.
- **Dedicated `packages/db` with Prisma 6** (runner up: Prisma inside `packages/shared`): keeps database binaries and `PrismaClient` shared by `api` and `worker` without polluting the browser bundle in `web`, and pins Prisma 6 for stable `DATABASE_URL` migrations on `node:22-slim`.
- **Native ESM and Zod v3** (runner up: Zod v4): keeps `jose` (ESM only), `tsx`, Vite, and `@asteasolutions/zod-to-openapi` compatible without module or schema version conflicts.
- **`jose` for JWTs** (runner up: `jsonwebtoken`): modern, zero dependency, standards compliant JWT signing and verification with clean TypeScript types.
- **`bcryptjs` for password hashing** (runner up: `argon2`): pure JavaScript avoids native C++ compilation failures across macOS and Linux Docker container architectures.
- **`tsx` for local TypeScript execution** (runner up: `ts-node`): fast esbuild powered watch mode with clean ESM and workspace support inside containers.
- **`@asteasolutions/zod-to-openapi` with `swagger-ui-express`** (runner up: hand written YAML): generates OpenAPI docs straight from the shared Zod schemas so docs never drift from validation.
- **Stock `rabbitmq:4-management` without custom plugins** (runner up: custom Docker image with `rabbitmq_delayed_message_exchange`): avoids maintaining a custom broker image while teaching per delay TTL plus dead letter retry queues (no head of line blocking) and a simple Postgres release loop for quiet hours.
- **RabbitMQ fanout exchange plus `@microsoft/fetch-event-source`** (runner up: native `EventSource` with a query ticket): reuses the broker you already operate and lets the React app send the standard `Authorization: Bearer` header on SSE requests without leaking tokens into URLs (basis: Server Sent Events for unidirectional status streams).

## References

**Project sources**:
- `docs/scope/scope.md` (Tracer Bullet build approach, GA workflow tier, learning goals, and planned slices)
- Installed Agent Skills: `prisma/skills` (`.agents/skills/prisma-orm-setup/`, `.agents/skills/prisma-client-api/`, `.agents/skills/prisma-cli/`) and `docker/skills` (`.agents/skills/docker-compose-patterns/`, `.agents/skills/docker-build-strategies/`)

**Practices & standards**:
- Layered monolith with a separate background worker process
- AMQP 0 9 1 priority queues (`x-max-priority`) and dead letter exchanges (DLX)
- Server Sent Events (SSE) for unidirectional status streams

**Links**:
- Fastify docs: https://fastify.dev
- Hono docs: https://hono.dev
- BullMQ docs: https://docs.bullmq.io
- Drizzle ORM docs: https://orm.drizzle.team
- Resend docs: https://resend.com/docs
- Mailpit docs: https://mailpit.axllent.org
