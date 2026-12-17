# packages/shared

## Overview

Shared workspace package holding browser safe Zod v3 schemas and TypeScript contracts at the root export, plus Node only subpath exports for Pino logging and RabbitMQ (`amqplib`).

## Key files

| File | Owns |
|---|---|
| `src/index.ts` | Browser safe Zod v3 schemas and shared DTO types |
| `src/logger.ts` | Pino structured logger factory (`@notifyeer/shared/logger`) |
| `src/amqp.ts` | RabbitMQ `ConfirmChannel` wrapper with bounded prefetch and reconnect (`@notifyeer/shared/amqp`) |

## Commands

```bash
pnpm --filter @notifyeer/shared typecheck
```

## Conventions

- Keep `src/index.ts` 100% browser safe so `apps/web` never bundles Node dependencies.
- Pin Zod v3 to stay compatible with `@asteasolutions/zod-to-openapi`.

## Related specs

- [0001 Stack and architecture](../../docs/specs/0001-stack-and-architecture/index.md)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
