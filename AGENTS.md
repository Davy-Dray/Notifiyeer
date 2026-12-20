# Notifyeer

## Stack

- **Language / Runtime**: TypeScript (native ESM, strict mode) on Node.js 22 LTS (`tsx` in dev)
- **Workspace / Package manager**: `pnpm` workspaces (`apps/api`, `apps/worker`, `apps/web`, `packages/shared`, `packages/db`)
- **Infra / Orchestration**: PostgreSQL 16 (Prisma 6), RabbitMQ 4 (`amqplib`), Mailpit, all running in Docker Compose (`node:22-slim`)

## Build approach

**Tracer Bullet**: vertical end to end slices, thin but complete through every layer before widening any single layer.

## Commands

```bash
pnpm install              # Install workspace dependencies
docker compose up -d      # Boot postgres, rabbitmq, mailpit, api, worker, web
pnpm build                # Typecheck all packages and build apps/web
pnpm typecheck            # Run tsc --noEmit across all workspaces
pnpm lint                 # Check Biome lint and formatting
pnpm test                 # Run Vitest unit and integration suites
pnpm db:generate          # Regenerate Prisma client in packages/db
```

## Tooling

Chosen here and installed by `/develop tooling`: Biome (lint and format), Husky plus `lint-staged` (lint, format, and typecheck before commit), Vitest (unit and integration testing gate, set up by `/test`), and GitHub Actions CI (lint, typecheck, and build on push and PR).

## Git

- integration: on
- branch prefix: feat/
- commit: per-milestone

## Specs

Stored in `docs/specs/`. Format: `docs/specs/NNNN-title/` (`index.md`, `rationale.md`, optional `verify.md`) or `docs/specs/NNNN-title.md`.

## Rules

- Follow Clean Architecture inside feature folders (`domain`, `application`, `infrastructure`, `presentation`): outer layers depend on inner layers, domain has zero framework or ORM imports, and cross boundary data uses plain DTOs.
- Keep TypeScript strict (no `any`, exhaustive types, `noUncheckedIndexedAccess`), use named exports only (no default exports), and validate startup environment variables with Zod.
- Map typed domain errors cleanly in Express error middleware, register every public Express route in OpenAPI from shared Zod v3 schemas, enforce WCAG AA accessibility in `apps/web`, and use conventional commits (`feat:`, `fix:`, `docs:`, `chore:`).
- Unit test domain and application layers without infrastructure mocks; integration test adapters against real PostgreSQL and RabbitMQ.

## Agent skills

- [prisma-orm-setup](.agents/skills/prisma-orm-setup/): `prisma/skills`, Prisma ORM setup and database connection conventions
- [prisma-client-api](.agents/skills/prisma-client-api/): `prisma/skills`, Prisma Client query and transaction patterns
- [prisma-cli](.agents/skills/prisma-cli/): `prisma/skills`, Prisma CLI generate and migration workflows
- [docker-compose-patterns](.agents/skills/docker-compose-patterns/): `docker/skills`, Compose service wiring, health checks, and volumes
- [docker-build-strategies](.agents/skills/docker-build-strategies/): `docker/skills`, Dockerfile layering and caching practices
- [vitest](.agents/skills/vitest/): `antfu/skills`, Vitest unit, integration, and component testing conventions

MCP servers: `@modelcontextprotocol/server-postgres` (recommended), `ckreiling/mcp-server-docker` (recommended), `rabbitmq-mcp` (recommended)

## Context files

- [apps/api/AGENTS.md](apps/api/AGENTS.md): Express 5 HTTP API, OpenAPI docs, and SSE streaming
- [apps/worker/AGENTS.md](apps/worker/AGENTS.md): RabbitMQ consumer, priority queuing, retries, and email delivery
- [apps/web/AGENTS.md](apps/web/AGENTS.md): React and Vite companion web app
- [packages/shared/AGENTS.md](packages/shared/AGENTS.md): Shared Zod v3 contracts, Pino logger, and RabbitMQ client helper
- [packages/db/AGENTS.md](packages/db/AGENTS.md): Prisma 6 schema, migrations, and shared PostgreSQL client

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
