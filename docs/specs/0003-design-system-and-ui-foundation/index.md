# 0003. Notifyeer design system and UI foundation

**Date**: 2026-12-19
**Status**: In Progress

## Summary

Notifyeer will establish a shared visual system in `docs/design.md` and a responsive companion console shell in `apps/web` using Tailwind CSS v4 (a utility CSS framework configured directly in CSS), owned local React components backed by Radix UI primitives (headless accessible building blocks for modals, menus, selects, and toggles), and `lucide-react` icons. The console follows a calm technical aesthetic with light and dark mode support, Inter and JetBrains Mono typography, and color blind safe badges for every delivery status, priority, and channel defined in `@notifyeer/shared`. Building this thin foundation first lets Slices 1 through 7 snap into a consistent navigation shell, error boundary, toast system, and component library without reinventing styles or layout plumbing.

## Requirements

**User stories**:
- As a developer or operator using the Notifyeer companion console, I want a clear navigation shell with light and dark modes and consistent visual cues for delivery statuses, priorities, and channels so that I can inspect system state quickly without eye strain or visual ambiguity.
- As an engineer implementing Slices 1 through 7, I want a documented `docs/design.md`, a complete set of accessible base components, a typed `AuthShellContext` boundary, and a configured React Testing Library suite in `apps/web` so that every vertical slice builds screens quickly and consistently.
- As a keyboard or screen reader user, I want proper semantic landmarks, focus trapping in dialogs and mobile drawers, visible focus outlines, and text plus icon indicators on every status badge so that the console meets WCAG AA accessibility standards.

**Acceptance criteria**:
- **AC-1**: `docs/design.md` exists and defines the visual direction (calm technical console), light and dark semantic color tokens, Inter and JetBrains Mono typography scale, spacing and border radius rules, responsive breakpoints, domain badge mappings for all `DeliveryStatus`, `NotificationPriority`, `NotificationChannel`, and `UserRole` values from `@notifyeer/shared`, and base component usage guidelines.
- **AC-2**: `apps/web` configures Tailwind CSS v4 via `@tailwindcss/vite` with CSS first `@theme` tokens and `@custom-variant dark (&:where(.dark, .dark *))` in `apps/web/src/styles/tokens.css` (with `css.parser.tailwindDirectives: true` enabled in root `biome.json`), loads Inter and JetBrains Mono locally via `@fontsource` packages with system fallbacks, and supports light, dark, and system theme switching persisted in `localStorage` under `notifyeer-theme`, updating live on OS theme changes and guarded by a `try/catch` inline pre mount script in `apps/web/index.html` to prevent a flash of the wrong theme on reload.
- **AC-3**: The responsive application shell (`AppShell`) renders a persistent left sidebar on desktop (`>= 1024px`) and a Radix Dialog slide over drawer on mobile (`< 1024px`), with working React Router navigation across five core routes (`/` Overview and Send, `/topics`, `/logs`, `/preferences`, `/users`), an Admin `RoleBadge` on both the `/users` sidebar link and the `/users` page header, a non blocking `ApiHealthPill` in the sidebar footer backed by a shared `ApiHealthProvider` polling `GET /health` via `HealthResponseSchema` (parsing JSON even on HTTP `503` degraded responses), an unauthenticated centered card layout at `/login`, and a dev only `/design` component preview route gated by `import.meta.env.DEV`.
- **AC-4**: Owned, strictly typed (no `any`, named exports only) UI and domain components exist in `apps/web/src/components/ui/` and `apps/web/src/components/domain/`: `Button`, `Input`, `Textarea`, `Select` (Radix Select), `Switch` (Radix Switch), `Card`, `Badge`, `DeliveryStatusBadge`, `PriorityBadge`, `ChannelBadge`, `RoleBadge`, `DataTable`, `EmptyState`, `Alert`, `Toast` (`ToastProvider` and `useToast`), `Dialog` and `Drawer` (`side: "left" | "right"`, Radix Dialog), `DropdownMenu` (Radix DropdownMenu), `Skeleton`, and `ConnectionIndicator`, with every domain badge rendering both an icon and a readable label for every enum value from `@notifyeer/shared`.
- **AC-5**: `AuthShellContext` exposes a typed contract (`user`, `role`, `isAuthenticated`, `isLoading`, `isPreviewMode`) defaulting to a clearly labeled dev preview admin state without forcing redirects until Slice 1 wires real JWT authentication; Overview (`/`) preserves live Stack Readiness diagnostics from the shared `ApiHealthProvider` (with manual refresh and localized timestamp) while `/topics`, `/logs`, `/preferences`, `/users`, and `/login` render structured empty state or placeholder views ready for Slices 1 through 7.
- **AC-6**: Accessibility and resilience guardrails satisfy WCAG AA: semantic landmarks (`<header>`, `<nav>`, `<main>`), a keyboard accessible skip to main content link, visible `focus-visible` outlines, >= 4.5:1 normal text contrast in both light and dark modes, keyboard navigation and focus trapping in Radix modals and drawers, ARIA live regions (`role="status"` / `aria-live="polite"` for info, success, and warning toasts; `role="alert"` / `aria-live="assertive"` for persistent error toasts), icon plus label pairing on every domain badge, and a root React `ErrorBoundary` that catches unexpected render errors and offers a reset action.
- **AC-7**: `apps/web` adds `"test": "vitest run"` to `apps/web/package.json` and configures Vitest (`jsdom` environment plus `apps/web/src/test/setup.ts` with `@testing-library/jest-dom/vitest` and Radix DOM stubs) inside `apps/web/vite.config.ts` so `pnpm --filter @notifyeer/web test` verifies shell navigation, theme switching, domain badges, and core accessibility semantics without switching Node packages to `jsdom`; `pnpm lint`, `pnpm typecheck`, and `pnpm build` pass cleanly with zero Node or Prisma imports in the browser bundle.

## Decision

**Chosen option**: Option 1: Tailwind CSS v4 with semantic CSS custom properties, owned local components backed by Radix UI primitives, and `lucide-react` icons.

Define Notifyeer's visual language in `docs/design.md` and implement the companion console foundation in `apps/web` using Tailwind CSS v4 (`@tailwindcss/vite`), CSS custom property tokens for light and dark themes, owned React components in `src/components/ui/` built on headless Radix UI primitives (`Dialog`, `Select`, `Switch`, `DropdownMenu`), `lucide-react` icons, and locally bundled Inter and JetBrains Mono fonts.

**Implementation skills**: `tailwind-design-system` (`wshobson/agents`, `.agents/skills/tailwind-design-system/`) · `react-router` (`remix-run/react-router`, `.agents/skills/react-router/`) · `vitest` (`antfu/skills`, `.agents/skills/vitest/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**:
This feature introduces no PostgreSQL tables or Prisma migrations. It consumes existing browser safe Zod v3 schemas and TypeScript types exported from `@notifyeer/shared` (`HealthResponseSchema`, `DeliveryStatus`, `NotificationPriority`, `NotificationChannel`, `UserRole`) and defines three client side state contracts:

| Client state | Storage | Shape | Constraints |
|---|---|---|---|
| Theme preference (`ThemeMode`) | `localStorage` key `notifyeer-theme` | `"light" \| "dark" \| "system"` | Defaults to `"system"`; invalid stored values fall back to `"system"`; `localStorage` reads wrapped in `try/catch` |
| Auth shell contract (`AuthShellState`) | React context (`AuthShellContext`) | `{ user: { id: string; displayName: string; email: string } \| null; role: UserRole \| null; isAuthenticated: boolean; isLoading: boolean; isPreviewMode: boolean }` | Defaults to dev preview admin (`id: "00000000-0000-0000-0000-000000000000"`, `displayName: "Local Admin (Preview)"`, `email: "admin@notifyeer.local"`, `role: "admin"`, `isAuthenticated: true`, `isPreviewMode: true`) with no forced redirect until Slice 1 mounts real JWT auth |
| Toast queue (`ToastItem`) | React context (`ToastProvider`) | `{ id: string; variant: "info" \| "success" \| "warning" \| "error"; title: string; description?: string; durationMs?: number }` | Rendered at bottom right (`bottom-4 right-4`); `info`, `success`, and `warning` auto dismiss after 5000ms (`role="status"`, `aria-live="polite"`); `error` toasts stay open until manually dismissed (`role="alert"`, `aria-live="assertive"`); capped at 5 visible items |

**State transitions**:
- **Theme resolution**: stored `notifyeer-theme` (`"light" | "dark" | "system"`) resolves with `window.matchMedia("(prefers-color-scheme: dark)")` to the active DOM class `.dark` on `document.documentElement`. `ThemeToggle` uses a three option `DropdownMenu` (`Light`, `Dark`, `System`), updates `localStorage` and `.dark` immediately, and subscribes to `matchMedia` `"change"` events whenever mode is `"system"`.
- **API health indicator (`ApiHealthProvider` / `useApiHealth`)**: `checking` (initial mount) -> `healthy` (`GET /health` parses via `HealthResponseSchema` with `status: "ok"`) | `degraded` (`GET /health` parses via `HealthResponseSchema` with `status: "degraded"`, even when HTTP status is `503`) | `unreachable` (network failure, non JSON response, or schema parse failure). Fetches once on mount, polls every 30 seconds while mounted, and exposes a manual `refresh()` action so Overview `/` and `ApiHealthPill` share one request.
- **Mobile navigation drawer**: `closed` <-> `open` (triggered by header menu button; automatically resets to `closed` on route change or Escape key).

**UI and component surface**:

*Routes (`apps/web/src/App.tsx`)*:
| Route | Layout | Purpose in foundation build | Future slice owner |
|---|---|---|---|
| `/` | `AppShell` | Overview and live Stack Readiness (`/health` check for API, PostgreSQL, RabbitMQ) plus quick links to sections | Slice 1 (adds Direct Send card) |
| `/topics` | `AppShell` | Structured placeholder empty state describing subject subscriptions and broadcast fanout | Slice 2 |
| `/logs` | `AppShell` | Structured placeholder empty state previewing status, priority, and channel filter layout | Slices 1, 6, and 7 |
| `/preferences` | `AppShell` | Structured placeholder empty state describing channel preferences and quiet hours | Slices 4 and 5 |
| `/users` | `AppShell` | Structured placeholder empty state badged `Admin` in the sidebar | Slice 1 |
| `/login` | `AuthLayout` | Centered unauthenticated sign in card shell with disabled or preview notice until Slice 1 wires JWT login | Slice 1 |
| `/design` | `AppShell` | Dev only (`import.meta.env.DEV`) interactive gallery rendering every base UI component, domain badge, alert, dialog, drawer, and toast trigger | Foundation only |
| `*` | `AppShell` | Clean 404 Not Found empty state with link back to `/` | Foundation |

*Design tokens (`docs/design.md` and `apps/web/src/styles/tokens.css`)*:
- **Neutrals**: crisp zinc scale for light surfaces (`#ffffff` canvas, `#f4f4f5` subtle surface, `#e4e4e7` 1px borders, `#18181b` primary ink, `#52525b` muted ink) and dark surfaces (`#09090b` canvas, `#18181b` card surface, `#27272a` 1px borders, `#fafafa` primary ink, `#a1a1aa` muted ink), all maintaining >= 4.5:1 text contrast.
- **Primary accent**: `#4f46e5` (6.3:1 with `#ffffff` text) for solid primary buttons in both light and dark modes; `#4f46e5` for light mode accent text and active navigation indicators; `#818cf8` for dark mode links, accent text, and focus rings (passing >= 4.5:1 WCAG AA contrast on `#09090b` and `#18181b`).
- **Semantic feedback tokens**: define explicit light and dark CSS custom property pairs (`--color-info-*`, `--color-success-*`, `--color-warning-*`, `--color-danger-*`, plus subtle tinted surface, border, and foreground tokens for every badge color family) in `tokens.css` so `Alert`, `Toast`, `Button` danger, `ConnectionIndicator`, `ApiHealthPill`, and all domain badges meet WCAG AA contrast with zero hardcoded hex values in JSX.
- **Typography**: Inter (`@fontsource-variable/inter`) for UI copy and headings; JetBrains Mono (`@fontsource-variable/jetbrains-mono`) for UUIDs, subject slugs, timestamps, and JSON payloads.
- **Domain badge palette (exhaustive over `@notifyeer/shared` enums, every badge renders icon plus label)**:
  - `DeliveryStatus`: `queued` (slate + Clock), `held` (amber + Moon), `processing` (blue + Loader2), `sent` (emerald + CheckCircle2), `failed` (orange + AlertTriangle), `dead_letter` (red + XOctagon).
  - `NotificationPriority`: `low` (slate + ArrowDown), `normal` (zinc + Minus), `high` (amber + ArrowUp), `urgent` (red + Zap).
  - `NotificationChannel`: `email` (indigo + Mail), `sms` (teal + MessageSquare), `push` (violet + Bell).
  - `UserRole`: `admin` (indigo + Shield), `member` (zinc + User).
- **Brand mark**: inline geometric SVG (`BrandMark.tsx`) pairing a simple bell pulse mark with the "Notifyeer" wordmark (zero external image assets).

*Owned component inventory (`apps/web/src/components/`)*:
- `layout/`: `AppShell`, `Sidebar`, `MobileDrawer`, `TopBar`, `AuthLayout`, `BrandMark`, `ApiHealthPill`, `ThemeToggle`, `ErrorBoundary`.
- `ui/`: `Button` (variants: primary, secondary, ghost, danger; sizes: sm, md, lg; loading state), `Input`, `Textarea`, `Select` (Radix Select), `Switch` (Radix Switch), `Card` (header, content, footer), `Badge`, `DataTable` (typed generic columns, responsive horizontal scroll container, loading skeleton rows, empty state slot), `EmptyState`, `Alert` (info, success, warning, error), `Toast` (`ToastProvider`, `useToast`), `Dialog` (Radix Dialog), `Drawer` (Radix Dialog slide over supporting `side: "left" | "right"`), `DropdownMenu` (Radix DropdownMenu), `Skeleton`, `ConnectionIndicator` (live, connecting, offline states for Slice 7 SSE).
- `domain/`: `DeliveryStatusBadge`, `PriorityBadge`, `ChannelBadge`, `RoleBadge` (exhaustive `Record<EnumType, ...>` maps so TypeScript fails compilation if a new enum value is added to `@notifyeer/shared` without a visual mapping).

**Value sourcing**:
| Action / UI element | Value produced / displayed | Source |
|---|---|---|
| Sidebar footer `ApiHealthPill` and Overview Stack Readiness card | `status` (`ok` / `degraded`), `dependencies.postgres`, `dependencies.rabbitmq`, localized `timestamp` (`Intl.DateTimeFormat`) | Shared `ApiHealthProvider` calling `GET /health` via Vite proxy, parsing JSON regardless of HTTP `503` and validating with `HealthResponseSchema` from `@notifyeer/shared` |
| Active theme class (`.dark`) and `ThemeToggle` label | Active theme (`light` / `dark`) and selected mode (`light` / `dark` / `system`) | `localStorage` key `notifyeer-theme` (wrapped in `try/catch`) combined with `window.matchMedia("(prefers-color-scheme: dark)")` and its `"change"` listener |
| Sidebar user footer and `/users` Admin `RoleBadge` | Current user `id`, `displayName`, `email`, `role`, and preview indicator | `AuthShellContext` (default dev preview admin state in foundation; replaced by JWT session context in Slice 1) |
| `DeliveryStatusBadge`, `PriorityBadge`, `ChannelBadge`, `RoleBadge` | Exhaustive label, icon, and semantic color classes | Typed `Record` lookup tables keyed by `DeliveryStatus`, `NotificationPriority`, `NotificationChannel`, and `UserRole` from `@notifyeer/shared` |
| `/design` route availability | Whether `/design` route and sidebar dev link mount | Vite build flag `import.meta.env.DEV` (stripped from production builds) |
| `ErrorBoundary` fallback screen | Error recovery message and reload/reset action | React error boundary `componentDidCatch` state |

**Key invariants**:
- Every visual token used by components resolves through semantic CSS custom properties defined in `apps/web/src/styles/tokens.css`, never hardcoded hex colors inside JSX or component files.
- Every domain badge component uses an exhaustive TypeScript `Record` keyed by the union types from `@notifyeer/shared` so adding a status, priority, or channel fails `pnpm typecheck` until styled.
- `apps/web` imports only the browser safe root entry `@notifyeer/shared` and never imports `@notifyeer/db`, `@notifyeer/shared/amqp`, `@notifyeer/shared/logger`, or Node built ins.
- All React components and utilities use named exports only (no default exports) and strict TypeScript with zero `any`.
- Every status, priority, and channel badge pairs color with both a text label and an icon so meaning never relies on color alone.
- Every interactive control (buttons, links, inputs, Radix dialogs, selects, switches, drawers) is reachable and operable by keyboard with a visible focus ring.

**Security model**:
- This foundation introduces no authentication backend or sensitive data storage.
- `localStorage` stores only the non sensitive `notifyeer-theme` preference (`"light" | "dark" | "system"`).
- `AuthShellContext` clearly labels its foundation default as `Preview mode` so operators never mistake it for a real authenticated session before Slice 1 implements JWT bearer auth.
- The `/design` component gallery is gated behind `import.meta.env.DEV` so internal preview routes are not exposed in production builds.

**Configuration required**:
No new environment variables or secrets are required. `apps/web` continues to use the existing `API_PROXY_TARGET` Vite dev proxy setting (defaulting to `http://api:4000`).

**Critical test scenarios**:
- Happy path: Rendering `App` displays `AppShell` with all five navigation links, navigates cleanly between `/`, `/topics`, `/logs`, `/preferences`, `/users`, and `/login`, and displays parsed Stack Readiness data when `/health` responds `200`, verifies **AC-3**, **AC-5**.
- Theme persistence: Switching theme updates the `.dark` class on `document.documentElement` and persists `"dark"` or `"light"` to `localStorage` under `notifyeer-theme`, verifies **AC-2**.
- Exhaustive domain badges and accessibility: Every `DeliveryStatus`, `NotificationPriority`, and `NotificationChannel` enum value renders an accessible text label and SVG icon, the skip link targets `<main>`, and Radix `Dialog` traps focus and closes on Escape, verifies **AC-4**, **AC-6**.
- Failure case: When `/health` rejects or returns an invalid payload, `ApiHealthPill` and Overview render an `unreachable` error state without crashing, and throwing inside a child route triggers `ErrorBoundary` with a working recovery button, verifies **AC-3**, **AC-6**.
- Build and bundle hygiene: `pnpm --filter @notifyeer/web test`, `pnpm lint`, `pnpm typecheck`, and `pnpm build` succeed cleanly with no default exports or forbidden workspace imports, verifies **AC-1**, **AC-7**.

## Build plan

Ordered in **Tracer Bullet** sequence: define the visual contract first, stand up the thin themed shell end to end across all routes so the running app works immediately, then fill out the complete owned component library and lock in automated component and accessibility tests.

1. Write `docs/design.md` documenting the calm technical console visual direction, light and dark semantic color tokens (with WCAG AA contrast ratios), Inter and JetBrains Mono typography scale, spacing, breakpoints, exhaustive domain badge mappings (including `UserRole`), and base component rules, satisfies **AC-1**.
2. Install and configure Tailwind CSS v4 (`@tailwindcss/vite`, `tailwindcss`), `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`, `clsx`, `tailwind-merge`, and `lucide-react` in `apps/web`, enable `css.parser.tailwindDirectives: true` in root `biome.json`, create `apps/web/src/styles/tokens.css`, `apps/web/src/lib/cn.ts`, `ThemeProvider` (with `matchMedia` change listener), `ThemeToggle` (three option dropdown), and the `try/catch` pre mount theme script in `apps/web/index.html`, satisfies **AC-2**.
3. Install headless Radix UI primitives (`@radix-ui/react-dialog`, `@radix-ui/react-select`, `@radix-ui/react-switch`, `@radix-ui/react-dropdown-menu`), build the responsive `AppShell` (desktop sidebar, mobile Radix drawer, `TopBar`, `BrandMark`, shared `ApiHealthProvider` parsing HTTP `503` degraded payloads, `ApiHealthPill`, `AuthLayout`, `AuthShellContext`, `ErrorBoundary`, `ToastProvider` with polite and assertive ARIA live regions, skip to content link), and wire all routes (`/`, `/topics`, `/logs`, `/preferences`, `/users`, `/login`, `*`, and dev only `/design`) with live Stack Readiness on `/` and structured empty states on the remaining sections, satisfies **AC-3**, **AC-5**, **AC-6**.
4. Build the owned UI component library (`Button`, `Input`, `Textarea`, `Select`, `Switch`, `Card`, `Badge`, `DataTable`, `EmptyState`, `Alert`, `Dialog`, `Drawer` supporting `left` and `right`, `DropdownMenu`, `Skeleton`, `ConnectionIndicator`) and exhaustive domain badges (`DeliveryStatusBadge`, `PriorityBadge`, `ChannelBadge`, `RoleBadge`), and render every variant and state on the dev `/design` gallery page, satisfies **AC-4**, **AC-6**.
5. Add `"test": "vitest run"` to `apps/web/package.json`, configure Vitest (`jsdom` plus `apps/web/src/test/setup.ts` with `@testing-library/jest-dom/vitest` and Radix DOM stubs) in `apps/web/vite.config.ts`, write `*.test.tsx` tests covering navigation, `/health` `200`/`503`/error handling, theme persistence, `ErrorBoundary`, domain badges, and keyboard accessibility, rebuild the Docker web dev image (`docker compose build web`) so the container picks up new dependencies, and verify `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` pass cleanly, satisfies **AC-7**.

## Consequences

**Positive**:
- Slices 1 through 7 inherit one consistent layout shell, token palette, toast system, and component set without duplicating CSS or accessibility logic.
- Exhaustive TypeScript maps for domain badges guarantee visual parity whenever `@notifyeer/shared` enums evolve.
- Bundling `@fontsource` fonts locally keeps the Docker Compose learning environment fast and reproducible even offline.
- Adding React Testing Library in `apps/web` enables genuine component and accessibility tests for every upcoming UI slice.

**Negative / tradeoffs**:
- Owning local wrapper components around Radix UI primitives requires more upfront component code in this foundation than dropping in a pre styled kit like Mantine.
- Maintaining both light and dark semantic tokens means every new custom style in later slices must be checked for WCAG AA contrast in both modes.
- Adding Tailwind CSS v4, Radix UI, Lucide, and fontsource packages slightly increases `apps/web` install and build times compared to inline styles.

**Neutral**:
- `apps/web/src/App.tsx` replaces its initial inline styled `StatusPage` with the `AppShell` router while keeping live Stack Readiness diagnostics on `/`.
- `AuthShellContext` acts as a temporary preview seam that Slice 1 will replace with real JWT login and session persistence.

## Follow-up

- [ ] Add `tailwind-design-system` (`.agents/skills/tailwind-design-system/`) and `react-router` (`.agents/skills/react-router/`) to `apps/web/AGENTS.md` under `## Agent skills` (area specific to `apps/web`, not root `AGENTS.md`).
- [ ] Optional MCP servers selected during design (`kush1nado/tailwindcss-mcp` and `Streen9/react-mcp`): connect them in your local MCP settings if you want live Tailwind or React MCP assistance, and note them in `apps/web/AGENTS.md`.
- [ ] Consider installing the `radix-ui` design system skill individually if needed during `/develop` (the multi flag install selected `tailwind-design-system` from `wshobson/agents`).
- [ ] In Slice 1 (Direct notification loop), replace `AuthShellContext`'s default preview state with real JWT authentication and wire the `/login` form to `POST /api/v1/auth/login`.
