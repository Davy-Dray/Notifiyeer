# Notifyeer Design System

This document defines the visual direction, layout rules, typography, semantic tokens, domain badge mappings, and component conventions for the Notifyeer companion console (`apps/web`).

The executable token values live in [`apps/web/src/styles/tokens.css`](../apps/web/src/styles/tokens.css). Always reference semantic tokens via Tailwind CSS v4 utilities or CSS custom properties rather than hardcoding hex colors in JSX.

## Visual Direction and Character

**Calm technical console.** Notifyeer is a developer and operator tool for inspecting notification delivery, managing topic subscriptions, tuning quiet hours, and diagnosing retries. The interface stays quiet, structured, and high contrast so status signals stand out immediately without visual noise.

### Build Mandate

- **Clarity over decoration**: crisp 1px borders, neutral surfaces, and restrained indigo accents keep focus on live delivery state and controls.
- **First class light and dark themes**: every surface, border, ink, focus ring, and badge family has explicit light and dark token pairs passing WCAG AA contrast.
- **Never color alone**: every status, priority, channel, and role indicator pairs its semantic tint with both an icon (`lucide-react`) and a readable text label.
- **Complete product surfaces**: every route ships with a clear header, context copy, loading and error handling, and an informative empty state rather than a bare stub.
- **Keyboard and screen reader native**: semantic landmarks (`<header>`, `<nav>`, `<main>`), skip link, visible `focus-visible` outlines, Radix UI focus trapping, and polite/assertive ARIA live regions.

## Color System

Token definitions live in `apps/web/src/styles/tokens.css` under `@theme` (light defaults) and `.dark` (dark overrides, activated via `@custom-variant dark (&:where(.dark, .dark *))`).

### Neutral Surfaces and Ink

| Semantic token | Light value | Dark value | Role & WCAG AA contrast |
|---|---|---|---|
| `--color-canvas` | `#ffffff` | `#09090b` | Primary page canvas |
| `--color-surface` | `#ffffff` | `#18181b` | Elevated card, sidebar, and dialog background |
| `--color-surface-subtle` | `#f4f4f5` | `#27272a` | Secondary surface, table header, hover fill |
| `--color-border` | `#e4e4e7` | `#27272a` | 1px structural dividers and card borders |
| `--color-border-strong` | `#71717a` | `#71717a` | Input borders and control outlines (4.83:1 light / 3.67:1 dark on surface) |
| `--color-ink` | `#18181b` | `#fafafa` | Primary headings and body copy (17.7:1 light / 18.8:1 dark) |
| `--color-ink-muted` | `#52525b` | `#a1a1aa` | Secondary labels, helper copy, metadata (7.5:1 light / 7.8:1 dark) |

### Primary Accent and Focus

| Semantic token | Light value | Dark value | Role & WCAG AA contrast |
|---|---|---|---|
| `--color-accent` | `#4f46e5` | `#4f46e5` | Primary button fill (6.3:1 with `#ffffff` text) |
| `--color-accent-hover` | `#4338ca` | `#4338ca` | Primary button hover fill |
| `--color-accent-foreground` | `#ffffff` | `#ffffff` | Text on solid accent fills |
| `--color-accent-text` | `#4f46e5` | `#818cf8` | Links, active navigation ink (6.3:1 light / 6.7:1 dark) |
| `--color-accent-subtle` | `#eef2ff` | `#1e1b4b` | Active nav background and subtle accent tint |
| `--color-ring` | `#4f46e5` | `#818cf8` | Keyboard `focus-visible` outline (2px solid with 2px offset) |

### Semantic Feedback Tokens

Each feedback family (`info`, `success`, `warning`, `danger`) defines `-surface`, `-border`, `-ink`, and `-solid` tokens in `tokens.css` so `Alert`, `Toast`, `Button` danger, `ConnectionIndicator`, and `ApiHealthPill` maintain >= 4.5:1 text contrast in both themes.

| Family | Light ink on subtle surface | Dark ink on subtle surface | Usage |
|---|---|---|---|
| `info` (blue) | `#1d4ed8` on `#eff6ff` | `#93c5fd` on `#172554` | Processing state, informational alerts and toasts |
| `success` (emerald) | `#047857` on `#ecfdf5` | `#6ee7b7` on `#052e16` | Sent status, healthy API, live SSE, success toasts |
| `warning` (amber) | `#b45309` on `#fffbeb` | `#fcd34d` on `#451a03` | Held status, high priority, degraded API, warning alerts |
| `danger` (red) | `#b91c1c` on `#fef2f2` | `#fca5a5` on `#450a0a` | Dead letter, urgent priority, unreachable API, error toasts, destructive buttons |

Additional domain badge families (`slate`, `zinc`, `orange`, `indigo`, `teal`, `violet`) follow the same `surface` / `border` / `ink` CSS variable pattern in `tokens.css`.

## Typography

Fonts are bundled locally with `@fontsource-variable/inter` and `@fontsource-variable/jetbrains-mono` so Docker and offline environments render identically without external CDN calls.

- **UI sans (`--font-sans`)**: `"Inter Variable", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif`
- **Monospace (`--font-mono`)**: `"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`

| Role | Size / Line height | Weight | Font | Usage |
|---|---|---|---|---|
| Page title (`h1`) | `1.5rem` (24px) / `2rem` | `600` | Sans | Single primary page heading per route |
| Section heading (`h2`) | `1.125rem` (18px) / `1.5rem` | `600` | Sans | Card group titles and major sections |
| Card title (`h3`) | `0.9375rem` (15px) / `1.375rem` | `600` | Sans | Individual cards, dialogs, and empty states |
| Body copy | `0.875rem` to `1rem` (14px–16px) / `1.5` | `400` | Sans | Descriptions, table cells, form inputs (constrain long prose to 65ch) |
| Label / UI control | `0.875rem` (14px) / `1.25rem` | `500` | Sans | Form labels, nav items, buttons |
| Caption / Badge | `0.75rem` (12px) / `1rem` | `500` | Sans | Badges, helper text, table column headers |
| Technical data | `0.8125rem` (13px) / `1.25rem` | `400–500` | Mono | UUIDs, subject slugs, ISO timestamps, JSON payloads |

## Spacing, Radius, and Layout

- **Base spacing unit**: `4px` (`0.25rem`). Use Tailwind's spacing scale (`gap-2`, `gap-4`, `p-4`, `p-6`).
- **Border radius**:
  - Inputs, buttons, nav items, small containers: `--radius-md` (`0.375rem` / `6px`)
  - Cards, alerts, dialogs, toasts: `--radius-lg` (`0.5rem` / `8px`)
  - Badges and status pills: `9999px` (pill)
- **Elevation**: Prefer crisp 1px borders (`border-border`) on flat surfaces. Reserve subtle shadows (`--shadow-sm`, `--shadow-md`, `--shadow-lg`) for floating overlays (`DropdownMenu`, `Select`, `Toast`, `Dialog`, `Drawer`).
- **Layout shell**:
  - Desktop sidebar width: `16rem` (`256px`), persistent on `lg` (`>= 1024px`).
  - Top bar height: `3.5rem` (`56px`).
  - Main content container: max width `72rem` (`1152px`), centered with `px-4 py-6 sm:px-6 lg:px-8`.

## Responsive Behavior

| Breakpoint | Width | Layout behavior |
|---|---|---|
| Mobile / Tablet | `< 1024px` (`< lg`) | Persistent sidebar collapses; `TopBar` shows menu button opening a left-side Radix `Drawer` with focus trap and auto-close on navigation. Touch targets maintain `>= 44x44px` hit area. |
| Desktop | `>= 1024px` (`lg+`) | Persistent left `Sidebar` (`256px`) with `BrandMark`, primary navigation, `ApiHealthPill`, and preview user footer; `TopBar` shows route context and `ThemeToggle`. |

Data tables wrap in an overflow-x scroll container (`overflow-x-auto`) so dense columns remain readable on narrow screens without breaking page width.

## Domain Badge Mappings

Every domain badge in `apps/web/src/components/domain/` uses an exhaustive TypeScript `Record` keyed by the union types exported from `@notifyeer/shared`. Every badge renders both its Lucide icon (`aria-hidden="true"`) and its visible text label.

### DeliveryStatus (`DeliveryStatusBadge`)

| Enum value | Label | Color family | Icon (`lucide-react`) |
|---|---|---|---|
| `queued` | Queued | `slate` | `Clock` |
| `held` | Held | `amber` | `Moon` |
| `processing` | Processing | `blue` | `Loader2` (animated spin, respects `prefers-reduced-motion`) |
| `sent` | Sent | `emerald` | `CheckCircle2` |
| `failed` | Failed | `orange` | `AlertTriangle` |
| `dead_letter` | Dead Letter | `red` | `XOctagon` |

### NotificationPriority (`PriorityBadge`)

| Enum value | Label | Color family | Icon (`lucide-react`) |
|---|---|---|---|
| `low` | Low | `slate` | `ArrowDown` |
| `normal` | Normal | `zinc` | `Minus` |
| `high` | High | `amber` | `ArrowUp` |
| `urgent` | Urgent | `red` | `Zap` |

### NotificationChannel (`ChannelBadge`)

| Enum value | Label | Color family | Icon (`lucide-react`) |
|---|---|---|---|
| `email` | Email | `indigo` | `Mail` |
| `sms` | SMS | `teal` | `MessageSquare` |
| `push` | Push | `violet` | `Bell` |

### UserRole (`RoleBadge`)

| Enum value | Label | Color family | Icon (`lucide-react`) |
|---|---|---|---|
| `admin` | Admin | `indigo` | `Shield` |
| `member` | Member | `zinc` | `User` |

## Base Component Usage Guidelines

All base components live in `apps/web/src/components/ui/` and layout components in `apps/web/src/components/layout/`. All exports are named exports with strict TypeScript props.

- **Buttons (`Button`)**: `primary` (main action, one per section), `secondary` (default outlined action), `ghost` (low emphasis toolbar/icon action), `danger` (destructive confirmation). Sizes: `sm`, `md`, `lg`. Supports `loading` with inline spinner and `aria-busy`.
- **Form controls (`Input`, `Textarea`, `Select`, `Switch`)**: always pair with a persistent `<label>` (via `id` / `htmlFor` or Radix label association), optional helper text, and error text linked via `aria-describedby` and `aria-invalid`.
- **Surfaces (`Card`, `Alert`, `EmptyState`, `Skeleton`)**: use `Card` (`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`) for grouped panels; use `Skeleton` for loading placeholders and `EmptyState` for unpopulated sections with clear next steps.
- **Data display (`DataTable`, `Badge`, `ConnectionIndicator`)**: `DataTable<T>` accepts typed column definitions, `isLoading` (renders skeleton rows), and `emptyState` slot. `ConnectionIndicator` displays `live`, `connecting`, and `offline` states for SSE streams.
- **Overlays (`Dialog`, `Drawer`, `DropdownMenu`, `Toast`)**: built on Radix UI primitives for automatic focus trapping, Escape dismissal, and focus restoration. `Drawer` supports `side: "left" | "right"`. `ToastProvider` renders bottom-right toasts (max 5 visible): `info`/`success`/`warning` auto-dismiss after 5000ms with `role="status"` and `aria-live="polite"`; `error` persists until dismissed with `role="alert"` and `aria-live="assertive"`.

## Do's and Don'ts

- **Do** use semantic Tailwind classes mapped from `tokens.css` (`bg-canvas`, `bg-surface`, `text-ink`, `text-ink-muted`, `border-border`, `bg-accent`).
- **Do** test both light and dark modes whenever adding a new surface or badge.
- **Do** honor `prefers-reduced-motion: reduce` on all transitions and loading animations.
- **Don't** hardcode hex colors or raw Tailwind palette colors in JSX when a semantic token exists.
- **Don't** convey status, priority, or channel with color alone or without a readable label.
- **Don't** import `@notifyeer/db`, `@notifyeer/shared/amqp`, or `@notifyeer/shared/logger` inside `apps/web`.
