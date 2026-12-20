# packages/db

## Overview

Shared PostgreSQL database package owning the Prisma 6 schema, SQL migrations, and singleton `PrismaClient` imported by `apps/api` and `apps/worker`.

## Key files

| File | Owns |
|---|---|
| `prisma/schema.prisma` | Prisma 6 PostgreSQL datasource, 5 enums, and 8 core models |
| `prisma/seed.ts` | Idempotent local development seed script (guarded against `NODE_ENV=production`) |
| `src/index.ts` | Singleton `prisma` client, `checkDatabaseHealth`, `Prisma`, and generated model/enum types |

## Commands

```bash
pnpm --filter @notifyeer/db generate
pnpm --filter @notifyeer/db migrate:dev
pnpm --filter @notifyeer/db seed
pnpm --filter @notifyeer/db typecheck
pnpm --filter @notifyeer/db test
```

## Conventions

- Never import `@notifyeer/db` from `apps/web`.
- Run `prisma generate` after any schema edit and verify migrations against the live PostgreSQL container.

## Related specs

- [0001 Stack and architecture](../../docs/specs/0001-stack-and-architecture/index.md)
- [0002 Notifyeer core data model](../../docs/specs/0002-data-model/index.md)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
