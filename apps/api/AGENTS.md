# apps/api

## Overview

Express 5 HTTP API serving `/api/v1`, readiness `/health`, OpenAPI `/docs`, and live Server Sent Events for Notifyeer.

## Key files

| File | Owns |
|---|---|
| `src/index.ts` | Startup, RabbitMQ connection, graceful shutdown |
| `src/app.ts` | Express app wiring, request logging, `/health`, `/docs`, `/api/v1`, error middleware |
| `src/openapi.ts` | OpenAPI 3.0 document generated from shared Zod v3 schemas |
| `src/shared/` | Startup env config (`JWT_SECRET`, `JWT_EXPIRES_IN`), correlation IDs, typed domain errors, and DTO mappers |
| `src/features/` | Clean Architecture vertical slices (`auth`, `users`, `notifications`, `deliveries`) |

## Commands

```bash
pnpm --filter @notifyeer/api dev
pnpm --filter @notifyeer/api typecheck
pnpm --filter @notifyeer/api test
```

## Conventions

- Inherit root `AGENTS.md` Clean Architecture, strict TypeScript, and named export rules.
- Organize features in folders under `src/` and register every route in `src/openapi.ts` using schemas from `@notifyeer/shared`.

## Related specs

- [0001 Stack and architecture](../../docs/specs/0001-stack-and-architecture/index.md)
- [0004 Direct notification loop](../../docs/specs/0004-direct-notification-loop/index.md)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
