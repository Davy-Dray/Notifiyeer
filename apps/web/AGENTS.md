# apps/web

## Overview

React 19 and Vite companion single page web app for managing users, topics, preferences, and live delivery logs via the Vite dev proxy to `http://api:4000`.

## Key files

| File | Owns |
|---|---|
| `vite.config.ts` | Vite dev server and `/api`, `/health`, `/docs` proxy rules |
| `src/App.tsx` | Router shell and top level views |
| `src/main.tsx` | React root mount |

## Commands

```bash
pnpm --filter @notifyeer/web dev
pnpm --filter @notifyeer/web build
pnpm --filter @notifyeer/web typecheck
```

## Conventions

- Inherit root `AGENTS.md` rules, including strict TypeScript, named exports, and WCAG AA accessibility hygiene.
- Import only the browser safe root export `@notifyeer/shared` (never `@notifyeer/shared/amqp`, `@notifyeer/shared/logger`, or `@notifyeer/db`).

## Related specs

- [0001 Stack and architecture](../../docs/specs/0001-stack-and-architecture/index.md)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
