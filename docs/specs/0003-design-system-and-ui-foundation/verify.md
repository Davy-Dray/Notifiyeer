# Verify: Design system and UI foundation · spec 0003 · updated 2026-12-19

_Steps derived from spec 0003 acceptance criteria and value sourcing rows. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [ ] Open `docs/design.md` and confirm it documents the calm technical console direction, light and dark semantic tokens with WCAG AA contrast ratios, Inter and JetBrains Mono type scale, spacing and breakpoints, exhaustive domain badge mappings (`DeliveryStatus`, `NotificationPriority`, `NotificationChannel`, `UserRole`), and base component rules → AC-1
- [ ] Start the app in dev mode and open `/` in a desktop viewport (`>= 1024px`) → persistent left sidebar shows Overview, Topics, Delivery Logs, Preferences, Users (with Admin `RoleBadge`), dev Design System link, `ApiHealthPill`, and Preview mode user card → AC-3, AC-5
- [ ] Resize the viewport below `1024px` → desktop sidebar hides, header menu button opens the left slide over Radix `Drawer`, navigating closes the drawer, and Escape dismisses it with focus restored → AC-3, AC-6
- [ ] Switch theme in `ThemeToggle` between Light, Dark, and System, then reload the page → `.dark` class on `<html>` updates immediately, `localStorage` stores `notifyeer-theme`, reload shows no flash of the wrong theme, and OS theme change updates live when set to System → AC-2
- [ ] Visit `/`, `/topics`, `/logs`, `/preferences`, `/users`, `/login`, and an unknown path `/missing` → each route renders its expected layout (`AppShell` or centered `AuthLayout` on `/login`), `/users` displays Admin `RoleBadge` in both sidebar and page header, and `/missing` renders the 404 empty state with a link back to `/` → AC-3, AC-5
- [ ] Verify `/health` value sourcing on `/` and `ApiHealthPill`: confirm `200` `ok` shows healthy operational cards with localized timestamp, `503` `degraded` still parses JSON and shows degraded state, and an unreachable API shows the error banner without crashing → AC-3, AC-5
- [ ] Open `/design` in dev mode → confirm every UI component (`Button`, `Input`, `Textarea`, `Select`, `Switch`, `Card`, `Badge`, `DataTable`, `EmptyState`, `Alert`, `Toast`, `Dialog`, `Drawer` left and right, `DropdownMenu`, `Skeleton`, `ConnectionIndicator`) and every domain badge value renders with an icon plus readable label → AC-4, AC-6
- [ ] Tab through the page from the top of the document → Skip to main content link appears on focus and moves focus to `#main-content`, focus outlines remain visible in light and dark modes, `Dialog` traps focus and closes on Escape, and info vs error toasts use polite status vs assertive alert live regions → AC-6
- [ ] Trigger a render error inside a child route → root `ErrorBoundary` displays the recovery card and resets cleanly on Try again → AC-6
- [ ] Build for production (`pnpm build`) and preview `/design` → `/design` is not mounted in production (`import.meta.env.DEV` is false) and falls through to the 404 route → AC-3

## Commands

- [ ] `pnpm --filter @notifyeer/web test` → all Vitest jsdom component, theme, navigation, and accessibility tests pass → AC-7
- [ ] `pnpm lint` → Biome passes cleanly across TypeScript, TSX, JSON, and Tailwind CSS v4 directives → AC-2, AC-7
- [ ] `pnpm typecheck` → all workspace packages pass strict TypeScript checks with zero `any` and zero default export violations → AC-4, AC-7
- [ ] `pnpm build` → all packages typecheck and `apps/web` Vite production bundle succeeds with local `@fontsource` fonts and zero `@notifyeer/db` or Node imports → AC-2, AC-7
- [ ] `docker compose build web` → dev image builds cleanly with all new `apps/web` dependencies → AC-7

## Acceptance-criteria coverage

- AC-1 covered by UI step 1 · AC-2 covered by UI step 4 and Command steps 2 and 4 · AC-3 covered by UI steps 2, 3, 5, 6, and 10 · AC-4 covered by UI step 7 and Command step 3 · AC-5 covered by UI steps 2, 5, and 6 · AC-6 covered by UI steps 3, 7, 8, and 9 · AC-7 covered by Command steps 1 through 5
