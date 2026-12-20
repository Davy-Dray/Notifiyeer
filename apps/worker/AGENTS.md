# apps/worker

## Overview

Standalone Node background worker consuming RabbitMQ priority queues, handling quiet hours holds, retries, channel delivery, and publishing live status events.

## Key files

| File | Owns |
|---|---|
| `src/index.ts` | Worker boot, RabbitMQ connection, HTTP `/health` on port `4001`, graceful shutdown |
| `src/shared/config.ts` | Startup env validation (`SIMULATED_DELIVERY_DELAY_MS`, `WORKER_PREFETCH`) |
| `src/features/delivery/` | Clean Architecture RabbitMQ consumer, atomic delivery claim, and simulated channel adapter |

## Commands

```bash
pnpm --filter @notifyeer/worker dev
pnpm --filter @notifyeer/worker typecheck
pnpm --filter @notifyeer/worker test
```

## Conventions

- Inherit root `AGENTS.md` Clean Architecture, strict TypeScript, and named export rules.
- Always enforce bounded `amqplib` channel `prefetch`, publisher confirms, and idempotent delivery writes.

## Related specs

- [0001 Stack and architecture](../../docs/specs/0001-stack-and-architecture/index.md)
- [0004 Direct notification loop](../../docs/specs/0004-direct-notification-loop/index.md)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
