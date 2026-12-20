# Review, feat/tooling (design system and UI foundation), 2026-12-19

**Reviewed by**: Pro (contrasting review subagent)
**Scope**: 56 files (+ 3 untracked test files, uncommitted `apps/web/src/App.test.tsx` additions), branch vs `e6bb31e` (feature base on `feat/tooling`)
**Verdict**: Changes requested

## Summary

This change establishes Notifyeer's visual language in `docs/design.md`, wires Tailwind CSS v4 with local `@fontsource-variable` fonts and flash-free theme persistence, builds a responsive `AppShell` / `AuthLayout` router with a dev-only `/design` gallery, adds 16 owned UI primitives plus 4 exhaustive domain badge components backed by `@notifyeer/shared`, and configures Vitest with React Testing Library (30/30 tests pass; `tsc --noEmit` and `biome check .` pass cleanly; production `dist/` excludes `/design`, Prisma, `amqplib`, and `pino`). Overall code quality, strict TypeScript hygiene, and separation of browser-safe imports are strong. Five major issues should be fixed before merge: nested `<Link><Button>` interactive elements across six pages, a contradictory `"Authenticated"` label rendered for signed-out users in `Sidebar`, WCAG AA contrast failures in `tokens.css` (dark danger hover and light/dark `border-strong`), nested ARIA live regions in `Toast`, and overlapping-request race conditions in `ApiHealthProvider`.

## Major

### 🟠 Nested interactive `<Link><Button>` elements across six routes, `apps/web/src/pages/LoginPage.tsx:66`
**Problem**: Six pages wrap `<Button>` inside React Router `<Link>`: `LoginPage.tsx:66-71`, `LogsPage.tsx:81-83`, `NotFoundPage.tsx:15-17`, `PreferencesPage.tsx:35-37`, `TopicsPage.tsx:32-34`, and `UsersPage.tsx:35-37`.
**Why it matters**: Nesting `<button>` inside `<a>` is invalid HTML5, creates two Tab stops for a single control, and causes screen readers to announce conflicting roles (`link` + `button`), undermining AC-6's WCAG AA keyboard and semantic guarantees.
**Suggested fix**: Export a `buttonVariants()` class-name helper (or support an `asChild` Slot pattern) from `apps/web/src/components/ui/Button.tsx` and apply button styles directly to `<Link>` on all six pages.

### 🟠 Contradictory `"Authenticated"` footer status when signed out, `apps/web/src/components/layout/Sidebar.tsx:84`
**Problem**: The auth footer ternary only checks `isPreviewMode`: when `isPreviewMode` is `false` and `isAuthenticated` is `false` (`user === null`), line 74 displays `"Signed out"` while line 87 renders `"Authenticated"` directly underneath.
**Why it matters**: `AuthShellContext.test.tsx:39-72` explicitly exercises this signed-out override state (`isAuthenticated: false, isPreviewMode: false`), and missed the contradiction because it only asserted `"Preview mode"` was absent. Slice 1 will hit this immediately once real JWT sign-out is wired.
**Suggested fix**: Branch on `isPreviewMode`, then `isAuthenticated`, rendering `"Signed out"` (or hiding the status pill) when unauthenticated, and assert against `"Authenticated"` in `AuthShellContext.test.tsx`.

### 🟠 WCAG AA contrast failures in dark danger hover and `border-strong` tokens, `apps/web/src/styles/tokens.css:19`
**Problem**: Computed contrast ratios fail documented WCAG targets:
- Dark `--color-danger-solid-hover: #ef4444` (`tokens.css:182`) with `#ffffff` text is **3.76:1**, failing WCAG AA 4.5:1 normal text contrast on hover for `Button variant="danger"`.
- Light `--color-border-strong: #a1a1aa` (`tokens.css:19`) is **2.56:1** on `#ffffff` (**2.33:1** on `#f4f4f5`).
- Dark `--color-border-strong: #52525b` (`tokens.css:151`) is **2.29:1** on `#18181b` (**2.57:1** on `#09090b`).
Both fail WCAG 1.4.11 Non-text Contrast (3:1 for form/control boundaries) and contradict `docs/design.md:31`, which claims `>= 3:1 against canvas`.
**Why it matters**: Directly breaks AC-6 and the documented design token contract for destructive buttons and form control boundaries.
**Suggested fix**: Darken dark-mode `--color-danger-solid-hover` to `#b91c1c` (6.47:1 with white text, matching light mode), and set `--color-border-strong` to `#71717a` (zinc-500: **4.83:1** light on `#ffffff`, **3.67:1** dark on `#18181b`, **4.12:1** dark on `#09090b`).

### 🟠 Nested ARIA live regions cause duplicate or dropped toast announcements, `apps/web/src/components/ui/Toast.tsx:142`
**Problem**: `ToastProvider` wraps polite and assertive toast lists in `<div aria-live="polite" aria-atomic="false">` (`Toast.tsx:142`) and `<div aria-live="assertive" aria-atomic="false">` (`Toast.tsx:147`), while each child `ToastCard` (`Toast.tsx:168-169`) also sets `role={style.role}` (`"status"` / `"alert"`, which carry implicit `aria-live`) plus an explicit `aria-live={style.live}`.
**Why it matters**: Nesting live regions inside live regions produces duplicate speech or dropped updates across screen readers (NVDA, JAWS, VoiceOver), weakening AC-6's toast accessibility behavior.
**Suggested fix**: Keep `aria-live` (`polite` / `assertive`) on the persistent outer containers only (dropping redundant `aria-live` on `ToastCard`) — or remove `aria-live` from the containers if relying strictly on dynamically mounted `role="status"` / `role="alert"` cards. Verify `App.test.tsx` and `ui-components.test.tsx` role queries remain aligned with the chosen pattern.

### 🟠 Overlapping request race condition and missing timeout in `ApiHealthProvider`, `apps/web/src/context/ApiHealthProvider.tsx:41`
**Problem**: `loadHealth` guards only against unmounts via `mountedRef`, with no `AbortController`, request sequence counter, or fetch timeout. Additionally, overlapping manual `refresh()` calls let the first finishing request set `isRefreshing` back to `false` while the second is still pending.
**Why it matters**: A slower background 30s poll (or StrictMode double-mount fetch) resolving after a newer manual `refresh()` silently overwrites fresh `"degraded"` / `"unreachable"` / `"healthy"` state with stale data; a stalled `/health` request leaves manual refreshes spinning indefinitely. The polling branch itself also has no test coverage.
**Suggested fix**: Track an active request ID (and/or `AbortController` aborted on superseding fetch and unmount), only apply state and clear `isRefreshing` for the latest in-flight request, add a bounded timeout (e.g., `AbortSignal.timeout`), and add tests covering interval polling and overlapping responses.

## Minor

### 🟡 Side effect inside React state updater and silent eviction of error toasts, `apps/web/src/components/ui/Toast.tsx:91`
**Problem**: `setToasts((current) => ...)` mutates `timersRef.current` (`clearTimeout` and `delete`) inside the updater function (`Toast.tsx:98-102`). Separately, `next.slice(-MAX_VISIBLE_TOASTS)` evicts persistent `error` toasts when 5+ subsequent info/success toasts arrive.
**Why it matters**: `main.tsx:14` enables React `StrictMode`, which invokes state updaters twice to flag side effects; silent eviction also weakens the persistent-error guarantee when a burst of non-error toasts occurs.
**Suggested fix**: Perform dropped-toast timer cleanup outside the `setToasts` updater (e.g., via a `useEffect` synced to active toast IDs or a ref-backed queue), and consider evicting oldest non-error toasts before persistent error toasts when enforcing `MAX_VISIBLE_TOASTS`.

### 🟡 `DialogContent` lacks viewport max-height and scroll overflow, `apps/web/src/components/ui/Dialog.tsx:24`
**Problem**: Centered modal positioning omits `max-h-[calc(100vh-2rem)] overflow-y-auto`.
**Why it matters**: On short viewports or mobile landscape screens (especially once Slices 1–7 place forms inside dialogs), dialog headers and footer action buttons clip outside the viewport with no way to scroll to them.
**Suggested fix**: Constrain `DialogContent` with `max-h-[calc(100vh-2rem)] overflow-y-auto` (matching `Drawer`'s scrollable body).

### 🟡 `RadixSelect.Content` can clip long option lists, `apps/web/src/components/ui/Select.tsx:87`
**Problem**: `RadixSelect.Content` applies `max-h-64 overflow-hidden` without `flex flex-col` or constrained `overflow-y-auto` on `RadixSelect.Viewport` (and no scroll buttons).
**Why it matters**: Lists exceeding 16rem (such as IANA timezones in Slice 5 or growing topic lists in Slice 2) risk clipping unreachable options inside `overflow-hidden`.
**Suggested fix**: Make `RadixSelect.Content` a `flex flex-col` container with `Viewport` set to `max-h-60 overflow-y-auto` (or add Radix scroll up/down buttons).

### 🟡 Low-contrast unchecked `Switch` thumb and off-center checked offset, `apps/web/src/components/ui/Switch.tsx:64`
**Problem**: The unchecked thumb uses `bg-canvas` inside `bg-surface-subtle` (**1.10:1** light `#ffffff` on `#f4f4f5`; **1.34:1** dark `#09090b` on `#27272a`). Checked position `translate-x-5.5` (`22px`) leaves `2px` on the left when unchecked vs `4px` on the right when checked inside a `44px` bordered track.
**Why it matters**: The thumb is nearly indistinguishable from its track in dark mode without strong edge contrast, and `translate-x-6` (`24px`) gives symmetric `2px` padding.
**Suggested fix**: Use a high-contrast thumb token (e.g., `bg-surface` with `border border-border-strong` or `bg-ink-muted` when unchecked, `bg-accent-foreground` when checked) and adjust checked offset to `translate-x-6`.

### 🟡 Heading-level skip and misused `<CardTitle>` in `LoginPage` footer, `apps/web/src/pages/LoginPage.tsx:63`
**Problem**: `<CardFooter>` renders `<CardTitle className="text-xs font-normal text-ink-muted">No credentials required yet</CardTitle>`, which outputs an `<h3>` immediately after the page `<h1>` (`Sign in to Notifyeer`).
**Why it matters**: Skips heading level `<h2>` and uses heading semantics for plain footer caption text.
**Suggested fix**: Replace `<CardTitle>` with `<span className="text-xs text-ink-muted">`.

### 🟡 Dangling `aria-describedby` hint ID when `error` is set, `apps/web/src/components/ui/Input.tsx:16`
**Problem**: `Input.tsx:16`, `Textarea.tsx:26`, and `Select.tsx:46` compute `describedBy` from both `errorId` and `hintId`, even though `{hint && !error && ...}` hides the hint node whenever `error` is present.
**Why it matters**: Callers passing both `hint` and `error` emit a broken `aria-describedby` reference to an element ID that is not in the DOM.
**Suggested fix**: Set `const describedBy = error ? errorId : hintId;`.

### 🟡 Sub-44px mobile touch targets contradict `docs/design.md`, `apps/web/src/components/layout/ApiHealthPill.tsx:61`
**Problem**: `docs/design.md:93` specifies `>= 44x44px` touch targets below `1024px`, but `ApiHealthPill` refresh (`h-7 w-7`, 28px), `Toast` dismiss (`h-7 w-7`, 28px), `Dialog`/`Drawer` close (`h-9 w-9`, 36px), and `Sidebar` nav links inside `MobileDrawer` (`min-h-10`, 40px) fall short.
**Why it matters**: Violates the design doc's own mobile usability guideline (only `TopBar`'s hamburger menu hits `h-11 w-11`).
**Suggested fix**: Bump mobile hit areas to `min-h-11 min-w-11` (or `h-11 w-11 lg:h-7 lg:w-7` / responsive padding) where rendered on touch viewports.

### 🟡 Negative-margin coupling between `MobileDrawer` and `Drawer`, `apps/web/src/components/layout/MobileDrawer.tsx:29`
**Problem**: `MobileDrawer` passes `className="p-0"` to `Drawer` (which applies to `RadixDialog.Content`, not its padded body wrapper at `Drawer.tsx:68`) and compensates with `<div className="-m-4 h-[calc(100%+2rem)]">`.
**Why it matters**: Fragile layout coupling between `MobileDrawer` and `Drawer`'s internal padding that can distort scroll height on short viewports.
**Suggested fix**: Add an optional `contentClassName` prop to `Drawer` and pass `contentClassName="p-0"` from `MobileDrawer` without negative margins.

### 🟡 Duplicated enum option lists bypass `@notifyeer/shared` exhaustiveness, `apps/web/src/pages/LogsPage.tsx:13`
**Problem**: `LogsPage.tsx:13-36` hardcodes `STATUS_OPTIONS`, `PRIORITY_OPTIONS`, and `CHANNEL_OPTIONS`, and `DesignSystemPage.tsx:97-108` hardcodes enum arrays (`ReadonlyArray<DeliveryStatus>`, etc., which do not fail compilation if a new enum member is omitted).
**Why it matters**: Weakens the spec's single-source-of-truth invariant — adding a status, priority, or channel in `@notifyeer/shared` will update the badge configs via `Record` exhaustiveness, while silently drifting in `LogsPage` and `DesignSystemPage`.
**Suggested fix**: Derive arrays from `DeliveryStatusSchema.options`, `NotificationPrioritySchema.options`, `NotificationChannelSchema.options`, and `UserRoleSchema.options`, and read labels from `DELIVERY_STATUS_CONFIG`, `PRIORITY_CONFIG`, and `CHANNEL_CONFIG`.

### 🟡 Raw `error.message` displayed unconditionally in `ErrorBoundary`, `apps/web/src/components/layout/ErrorBoundary.tsx:60`
**Problem**: `ErrorBoundary` renders `error.message` directly to users in both development and production builds.
**Why it matters**: Unexpected runtime errors from libraries or API client code can surface internal details in production UI.
**Suggested fix**: Gate the raw `error.message` box behind `import.meta.env.DEV` (showing a generic recovery message in production while keeping the retry/reload actions).

### 🟡 `DataTable` loading state lacks screen-reader status semantics, `apps/web/src/components/ui/DataTable.tsx:67`
**Problem**: When `isLoading` is `true`, `<tbody>` contains only `aria-hidden="true"` `Skeleton` elements with no `aria-busy="true"` or screen-reader announcement.
**Why it matters**: Assistive technology users see an empty table with no indication that rows are loading.
**Suggested fix**: Set `aria-busy={isLoading || undefined}` on `<table>` and render an `sr-only` loading caption or live status announcement when `isLoading` is `true`.

### 🟡 Test gaps and dropped `onReset` assertion under `TEST_SIGNAL = configured`, `apps/web/src/App.test.tsx:189`
**Problem**: In the `ErrorBoundary` test (`App.test.tsx:189-194`), `rerender(<ErrorBoundary>...)` drops the `onReset` prop, so clicking `"Try again"` never verifies `onReset` fires. Other notable coverage gaps for configured Vitest:
- `ApiHealthProvider`: interval polling (`pollIntervalMs > 0`), overlapping fetch ordering, and unmount abort/cleanup.
- `ThemeProvider`: ignoring OS `matchMedia` changes when mode is explicitly `"light"` or `"dark"`, plus `localStorage` `try/catch` failure handling.
- `Dialog` / `Drawer`: focus trapping, focus restoration to trigger on close, and `side="left"` vs `side="right"` layout difference.
- `Toast`: unmount timer cleanup, persistent-error handling under queue overflow, and context hooks (`useToast`, `useApiHealth`, `useTheme`) throwing outside their providers.
- `DropdownMenu`: `DropdownMenuItem` selection and `ApiHealthPill` refresh button disabled/loading state.
**Why it matters**: Branching logic, error handling, and explicit AC-6 keyboard focus behaviors are only partially verified by the current 30 tests.
**Suggested fix**: Preserve and assert `onReset` with `vi.fn()` in `App.test.tsx` and add focused tests for the uncovered branches above in `/test`.

## Nits

- ⚪ `apps/web/src/context/ThemeProvider.tsx:60`, reads `localStorage` twice during initial mount (`mode` and `resolvedTheme` initializers) and redundantly re-applies `resolvedTheme` in `useEffect` after `setMode`.
- ⚪ `apps/web/src/components/layout/TopBar.tsx:14`, `pathname.startsWith(item.to)` would false-match future sibling prefixes like `/logs-archive`; prefer exact match or `${item.to}/`.
- ⚪ `apps/web/src/components/ui/Drawer.tsx:51`, omitting `description` leaves `RadixDialog.Content` without a description; consider explicitly passing `aria-describedby={undefined}` when `description` is absent to avoid Radix dev warnings.
- ⚪ `apps/web/src/components/ui/Toast.tsx:37` & `Alert.tsx:15`, semantic variant config maps (`info`, `success`, `warning`, `error`) are duplicated across both files and could share a helper module.
- ⚪ `apps/web/src/context/ApiHealthProvider.tsx:112` & `ThemeProvider.tsx:96`, context value objects are recreated inline on every render without `useMemo`.
- ⚪ `apps/web/src/components/layout/Sidebar.tsx:98`, footer link always reads `"Sign in"` even when `isAuthenticated && !isPreviewMode`, and `AuthShellState.isLoading` is not yet reflected in the shell.
- ⚪ `apps/web/src/App.tsx:27`, `ApiHealthProvider` mounts above `/login`, so `/health` polls every 30s on the unauthenticated sign-in page where health is not displayed.
- ⚪ `docs/design.md:32`, minor rounding drift in documented contrast ratios (`18.8:1` vs `19.06:1` dark ink/canvas; `7.5:1` vs `7.73:1` light muted; `7.8:1` vs `7.76:1` dark muted).

## Strengths

- Strict repo-convention adherence: zero `any`, zero default exports in `apps/web/src`, zero hardcoded hex colors outside `tokens.css`, browser-safe root `@notifyeer/shared` imports only, and clean `dist/` tree-shaking (`DesignSystemPage`, Prisma, `amqplib`, and `pino` all absent from production bundle).
- Exhaustive `Record<EnumType, ...>` maps across all four domain badge components (`DeliveryStatusBadge`, `PriorityBadge`, `ChannelBadge`, `RoleBadge`), pairing `aria-hidden` Lucide icons with readable text labels and `>= 4.88:1` contrast in both light and dark modes.
- Thoughtful `ApiHealthProvider` handling of HTTP `503` degraded JSON payloads validated through `HealthResponseSchema`, and clean flash-prevention script guarded by `try/catch` in `apps/web/index.html`.
- Strong automated hygiene: `pnpm --filter @notifyeer/web test` (30/30 passing in 2.7s), `pnpm --filter @notifyeer/web typecheck`, and `pnpm lint` (Biome, 86 files) all pass cleanly.

## Test coverage

Vitest (`jsdom` + Testing Library) is configured cleanly in `apps/web/vite.config.ts` and registered in root `vitest.config.ts` without polluting Node package environments. All 6 test files (30 tests) pass: shell navigation, `/health` `200`/`503`/network-failure/non-JSON/schema-failure/manual-recovery, `ThemeProvider` persistence & OS change handling in `system` mode, exhaustive badge rendering over all four Zod enum `.options`, `AuthShellContext` preview default, `Button` loading/disabled, `Input`/`Textarea`/`Select`/`Switch` accessible associations, `DataTable` states, `Dialog`/`Drawer` Escape close, and `Toast` auto-dismiss/persistence/cap. Remaining gaps (interval polling, request overlap races, `AuthShellContext` `"Authenticated"` regression, `ErrorBoundary` `onReset`, explicit-mode `matchMedia` ignore, `Dialog` focus trap/restoration, `localStorage` error fallback, and `Toast` unmount cleanup) are itemized in the Minor section above.
