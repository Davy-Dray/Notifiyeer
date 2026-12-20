# apps/web

## Overview

React 19 and Vite companion single page web app for managing users, topics, preferences, and live delivery logs via the Vite dev proxy to `http://api:4000`.

## Key files

| File | Owns |
|---|---|
| `vite.config.ts` | Vite dev server, `/api`/`/health`/`/docs` proxy rules, and Vitest `jsdom` config |
| `src/styles/tokens.css` | Tailwind CSS v4 `@theme` and `.dark` semantic color, font, and radius tokens |
| `src/App.tsx` | Router shell (`AppShell`, `AuthLayout`) and top level views |
| `src/main.tsx` | React root mount and local `@fontsource` font imports |
| `src/components/ui/` | Owned Radix UI backed base components (`Button`, `Dialog`, `Drawer`, `Select`, `Switch`, `Toast`, `DataTable`, etc.) |
| `src/components/domain/` | Exhaustive `@notifyeer/shared` domain badges (`DeliveryStatusBadge`, `PriorityBadge`, `ChannelBadge`, `RoleBadge`) |
| `src/context/` | Client state providers (`ThemeProvider`, `AuthShellContext`, `ApiHealthProvider`) |
| `src/lib/api-client.ts` | Typed browser fetch client with `notifyeer-token` Bearer auth and `401` session expiry handling |

## Commands

```bash
pnpm --filter @notifyeer/web dev
pnpm --filter @notifyeer/web build
pnpm --filter @notifyeer/web typecheck
pnpm --filter @notifyeer/web test
```

## Conventions

- Inherit root `AGENTS.md` rules, including strict TypeScript, named exports, and WCAG AA accessibility hygiene.
- Import only the browser safe root export `@notifyeer/shared` (never `@notifyeer/shared/amqp`, `@notifyeer/shared/logger`, or `@notifyeer/db`).
- Design system: build all UI to `docs/design.md` (art direction and the maximalist product bar); token values live in CSS (`src/styles/tokens.css`).

## Agent skills

- [tailwind-design-system](../../.agents/skills/tailwind-design-system/): `wshobson/agents`, Tailwind CSS v4 tokens, component variants, and responsive patterns
- [react-router](../../.agents/skills/react-router/): `remix-run/react-router`, React Router v7 declarative routing, layouts, and navigation

## Related specs

- [0001 Stack and architecture](../../docs/specs/0001-stack-and-architecture/index.md)
- [0003 Design system and UI foundation](../../docs/specs/0003-design-system-and-ui-foundation/index.md)
- [0004 Direct notification loop](../../docs/specs/0004-direct-notification-loop/index.md)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
