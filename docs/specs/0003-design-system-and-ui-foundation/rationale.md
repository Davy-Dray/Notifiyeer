# 0003. Notifyeer design system and UI foundation (Rationale)

## Context

Notifyeer's companion web app (`apps/web`) currently consists of a single inline styled `StatusPage` checking `/health`. Over the next seven vertical slices, `apps/web` will grow into a multi section console covering direct notification sending, topic subscriptions and broadcast fanout, priority selection, channel preferences, quiet hours configuration, retry and dead letter inspection, and live Server Sent Events delivery logs.

Without a shared visual language, token system, navigation shell, and base component library defined up front, each slice would invent its own inline styles, form layouts, badge colors, and modal patterns. That drift makes dense operational screens (like filtered delivery logs with six statuses, four priorities, and three channels) hard to scan and easy to break for keyboard or screen reader users.

At the same time, Notifyeer is a learning focused companion app running in Docker Compose with strict TypeScript, Biome formatting, named exports only, and WCAG AA accessibility rules. The UI foundation needs to stay lightweight, transparent to inspect, and cleanly decoupled from the backend authentication and API endpoints that Slice 1 has not built yet.

## Options considered

### Option 1: Tailwind CSS v4 with semantic CSS custom properties, owned local components backed by Radix UI primitives, and `lucide-react` icons

Configure Tailwind CSS v4 via `@tailwindcss/vite` using CSS first `@theme` tokens and `.dark` variable overrides in `tokens.css`. Build owned, strictly typed local components in `src/components/ui/` and `src/components/domain/`, delegating complex keyboard focus trapping, portal positioning, and ARIA state management to headless Radix UI primitives (`Dialog`, `Select`, `Switch`, `DropdownMenu`), paired with `lucide-react` icons and locally bundled `@fontsource` fonts.

**Pros**:
- Zero `tailwind.config.ts` or PostCSS boilerplate; CSS custom properties make light and dark theming straightforward and inspectable.
- Full ownership of markup, strict TypeScript props, and named exports without fighting a third party theme override API.
- Battle tested WCAG AA keyboard navigation, focus trapping, and screen reader attributes on modals, mobile drawers, selects, and switches.
- Locally bundled fonts and tree shaken icons work reliably offline inside Docker Compose.

**Cons**:
- More initial files to write in `src/components/ui/` than importing pre styled widgets from a full component library.
- Requires keeping Radix UI packages updated alongside React 19 minor releases.

### Option 2: Full pre styled UI library (such as Mantine or Chakra UI)

Install a comprehensive React component library with built in styling, theme provider, modals, tables, and form controls, and map `docs/design.md` tokens onto the library's theme configuration.

**Pros**:
- Fastest path to rich pre styled widgets like tables, drawers, and toast notifications with minimal custom CSS.
- Built in accessibility and dark mode utilities out of the box.

**Cons**:
- Larger runtime and CSS bundle overhead for a small companion console.
- Customizing every semantic domain badge and subtle technical border requires learning and overriding a heavy framework specific theme API, which obscures CSS fundamentals in a learning focused repo.

### Option 3: CSS Modules with hand built custom accessible components (no Tailwind, no Radix UI)

Write plain CSS Modules paired with global CSS custom properties in `tokens.css`, and implement dialogs, drawers, dropdown menus, selects, and switches directly using native HTML elements and custom React hooks.

**Pros**:
- Smallest dependency footprint with zero external styling or primitive libraries to maintain.
- Pure standard CSS and HTML semantics.

**Cons**:
- Slower responsive layout iteration across seven slices compared to Tailwind utility classes.
- Hand rolling focus traps, return focus handling, Escape stacking, and custom select keyboard navigation invites subtle WCAG AA regressions.

## Rationale

Option 1 fits Notifyeer's constraints best because it separates styling ownership from accessibility plumbing. Notifyeer's console has a specific operational vocabulary (six delivery statuses, four priority levels, three channels, live SSE connection state) that benefits from explicit semantic tokens in `docs/design.md` and `tokens.css` rather than overriding a heavy third party UI kit (Option 2). At the same time, strict WCAG AA accessibility is a root project rule in `AGENTS.md`, and headless Radix UI primitives eliminate the fragile focus trap and ARIA edge cases of hand rolling dialogs, drawers, and selects (Option 3).

Three supporting choices round out the foundation cleanly:
- **Local `@fontsource` fonts over Google Fonts CDN**: bundling Inter and JetBrains Mono locally guarantees deterministic typography inside Docker Compose even offline, with system sans and monospace fallbacks.
- **`clsx` plus `tailwind-merge` (`cn()` helper) over raw string concatenation**: prevents conflicting Tailwind utility classes when slices pass layout classes into reusable base components.
- **Pre mount inline theme script in `apps/web/index.html` over React `useEffect` only**: reading `notifyeer-theme` before React hydrates prevents a bright white flash when reloading in dark mode.
