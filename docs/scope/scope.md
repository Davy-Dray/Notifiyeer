# Scope: Notifyeer

Notifyeer is a learning focused notification system API with a small companion web app. It lets you practice building topic subscriptions, direct and broadcast delivery, priority queuing, user channel preferences, quiet hours with urgent bypass, automatic retries, and live delivery inspection.

**Build approach:** Tracer Bullet (prove the whole pipe works end to end in vertical slices before widening any single layer).
**Workflow:** GA (after `/develop`, run `/check verify`, `/test`, a fresh model `/check review`, and `/document`). The project default level of rigor. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build. Any feature can carry its own tag (for example `· Alpha` or `· Prototype`) to do more or less.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

## At a glance

| # | Feature | Phase | Status |
|---|---|---|---|
| 1 | Stack and architecture | Foundation | done |
| 2 | Coding standards and tooling | Foundation | done |
| 3 | Data model | Foundation | done |
| 4 | Design system and UI foundation | Foundation | done |
| 5 | Direct notification loop | Slice 1 | in-progress |
| 6 | Subject subscriptions and broadcast fanout | Slice 2 | planned |
| 7 | Priority queuing | Slice 3 | planned |
| 8 | Channel preferences and real email delivery | Slice 4 | planned |
| 9 | Quiet hours and urgent bypass | Slice 5 | planned |
| 10 | Retries and failure handling | Slice 6 | planned |
| 11 | Live delivery logs and user console | Slice 7 | planned |

## Foundations

### 1. Stack and architecture · done
spec [0001](../specs/0001-stack-and-architecture/index.md) · code in apps/, packages/, compose.yaml
Decide the stack for the API, database, background worker queue, email transport, and small web app, then scaffold a runnable project skeleton so every slice builds on real structure.
**Done when:** the stack is recorded in a spec, and the scaffolded API, worker, and web app boot locally and pass build.
- [x] Decide the stack (spec): `/architect stack and architecture`
- [x] Scaffold from the decision: `/develop stack and architecture`
- [x] Verify it: `/check verify stack and architecture`
- [ ] Test it: `/test stack and architecture` (skipped)
- [ ] Review it (fresh model): `/check review stack and architecture` (skipped)
- [ ] Document it: `/document stack and architecture` (skipped)

### 2. Coding standards and tooling · done
code in biome.json, .husky/, .github/workflows/ci.yml, package.json
Capture project conventions into root `AGENTS.md` from the real scaffolded codebase, then install lint, format, type checking, and `pre-commit` enforcement.
**Done when:** root `AGENTS.md` reflects the real stack, and lint, format, and `pre-commit` checks run clean.
- [x] Capture conventions and tooling choices: `/audit`
- [x] Install the tooling: `/develop tooling`

### 3. Data model · done
spec [0002](../specs/0002-data-model/index.md) · code in packages/db/, packages/shared/
Core entities and relationships that every slice builds on: users, authentication credentials, subjects (topics), subscriptions, channel preferences, quiet hours windows, notifications, and delivery logs.
**Done when:** schema migrations run cleanly and support subscriptions, priority queues, channel routing, quiet hours, and retry history without breaking changes.
- [x] Design it (spec): `/architect data model`
- [x] Build it: `/develop data model`
  - [x] Prisma schema, initial PostgreSQL migration, and `@notifyeer/db` re-exports (`AC-1`, `AC-2`, `AC-3`, `AC-6`)
  - [x] Shared browser safe Zod v3 enum and flat entity DTO schemas in `packages/shared` (`AC-5`)
  - [x] Idempotent local seed script and full typecheck/build verification (`AC-4`, `AC-6`)
- [x] Verify it: `/check verify data model`
- [x] Test it: `/test data model`
- [x] Review it (fresh model): `/check review data model`
- [x] Document it: `/document data model`

### 4. Design system and UI foundation · done
spec [0003](../specs/0003-design-system-and-ui-foundation/index.md) · code in docs/design.md, apps/web/
Shared visual language, navigation shell, and base components for the small companion web app covering users, topics, preferences, and delivery logs.
**Done when:** `design.md` defines layout, typography, colors, and base components, and the app shell renders with working navigation between sections.
- [x] Design it (spec): `/architect design system and UI foundation`
- [x] Build it: `/develop design system and UI foundation`
  - [x] Write `docs/design.md` visual system and configure Tailwind CSS v4 tokens, local fonts, and light and dark theming (`AC-1`, `AC-2`)
  - [x] Build responsive `AppShell`, navigation routes, shared `/health` indicator, `AuthShellContext`, `ErrorBoundary`, and `ToastProvider` (`AC-3`, `AC-5`, `AC-6`)
  - [x] Build owned Radix backed UI components, exhaustive `@notifyeer/shared` domain badges, and dev `/design` gallery (`AC-4`, `AC-6`)
  - [x] Configure Vitest with React Testing Library in `apps/web`, write component and accessibility tests, and verify Docker build and checks (`AC-7`)
- [x] Verify it: `/check verify design system and UI foundation`
- [x] Test it: `/test design system and UI foundation`
- [x] Review it (fresh model): `/check review design system and UI foundation`
- [x] Document it: `/document design system and UI foundation`

## Slice 1: Direct notification loop

### 5. Direct notification loop · in-progress
spec [0004](../specs/0004-direct-notification-loop/index.md) · code in packages/shared/, apps/api/, apps/worker/, apps/web/
The first vertical thread through every layer (merged with the walking skeleton): authenticate a caller or user, send one notification to one user via the API, enqueue it in the background worker, deliver it through one simulated channel, record the delivery log, and trigger and view it in the web app.
**Done when:** an authenticated request sends a single user notification through the queue to a simulated delivery, stores its status in delivery history, and is visible from the web app.
- [x] Design it (spec): `/architect direct notification loop`
- [x] Build it: `/develop direct notification loop`
  - [x] Shared Zod contracts, RabbitMQ priority topology, and reconnect plus publisher confirm helpers (`AC-1`, `AC-3`, `AC-4`, `AC-5`, `AC-6`)
  - [x] API JWT auth, role guards, admin user list, direct send with channel fallback, and broker failure handling (`AC-1`, `AC-2`, `AC-3`, `AC-4`, `AC-8`)
  - [x] Worker consumer with atomic idempotent claims and simulated adapter, plus cursor paginated delivery reads and OpenAPI (`AC-2`, `AC-5`, `AC-6`, `AC-8`)
  - [x] Companion web app JWT auth (`/login`), Overview Quick Send, `/logs` detail drawer, and unit, integration, and component tests (`AC-7`, `AC-8`)
- [ ] Verify it: `/check verify direct notification loop`
- [ ] Test it: `/test direct notification loop`
- [ ] Review it (fresh model): `/check review direct notification loop`
- [ ] Document it: `/document direct notification loop`

## Slice 2: Subject subscriptions and broadcast fanout

### 6. Subject subscriptions and broadcast fanout · needs a decision
Users can subscribe to and unsubscribe from subjects (topics), and sending one notification to a subject fans out individual queued deliveries to every subscribed user, with topic management in the web app.
**Done when:** users can subscribe and unsubscribe via API and web app, and publishing one notification to a subject creates and delivers an individual notification for each subscriber.
- [ ] Design it (spec): `/architect subject subscriptions and broadcast fanout`

## Slice 3: Priority queuing

### 7. Priority queuing · needs a decision
Notifications carry priority levels so important and urgent messages are processed ahead of normal and low priority traffic in the background queue, with priority controls and visibility in the web app.
**Done when:** under queued load, higher priority notifications are dispatched before lower priority ones without starving normal traffic, and priority is selectable and visible in the web app.
- [ ] Design it (spec): `/architect priority queuing`

## Slice 4: Channel preferences and real email delivery

### 8. Channel preferences and real email delivery · needs a decision
Users can set and change their preferred notification channel (email, SMS, or push) at any time via API or web app; the worker routes each notification to the user's current preferred channel, sending real email while simulating SMS and push.
**Done when:** updating a user's channel preference immediately changes where subsequent deliveries go, real email sends through the configured email transport, and SMS and push record simulated deliveries.
- [ ] Design it (spec): `/architect channel preferences and real email delivery`

## Slice 5: Quiet hours and urgent bypass

### 9. Quiet hours and urgent bypass · needs a decision
Users can configure quiet hours (start time, end time, and timezone) via API or web app; normal and low priority notifications arriving during quiet hours are held until the window ends, while urgent notifications break through immediately.
**Done when:** normal notifications sent during a user's quiet hours stay marked held and deliver automatically once quiet hours end, while urgent notifications deliver immediately.
- [ ] Design it (spec): `/architect quiet hours and urgent bypass`

## Slice 6: Retries and failure handling

### 10. Retries and failure handling · needs a decision
Failed channel deliveries retry automatically with backoff up to a retry limit before moving to a dead letter state, with failure reasons and retry attempts recorded in delivery history.
**Done when:** a simulated or real delivery failure triggers automatic retries with backoff, records each attempt, moves permanently failed items to a dead letter state, and shows failure details in the web app.
- [ ] Design it (spec): `/architect retries and failure handling`

## Slice 7: Live delivery logs and user console

### 11. Live delivery logs and user console
Expand the companion web app with filtering across delivery logs (by status, channel, priority, and user) and live status updates as notifications move from queued or held to sent or failed.
**Done when:** you can filter delivery history by status, channel, priority, or user in the web app and watch status transitions update live without manual page refreshes.
- [ ] Build it: `/develop live delivery logs and user console`

## Deferred
Out of scope for the current build pass, kept so the plan stays honest.
- **Real SMS provider integration**: send real SMS messages instead of simulated deliveries · needs a decision
- **Real push provider integration**: send real mobile or browser push notifications instead of simulated deliveries · needs a decision
- **Notification templates**: reusable message templates with variable substitution · needs a decision
- **Rate limiting and duplicate suppression**: protect users from notification floods and accidental duplicate sends · needs a decision

## Legend

**The decision box.** Every feature that needs a design decision carries one box ending with `(spec)`. Its wording varies (`Design it (spec)` normally, `Decide the stack (spec)` on Stack and architecture), so skills locate it by that `(spec)` suffix. Every other box is an execution box and `/architect` never ticks one.

**Feature lifecycle**: the scope updates as a feature moves; each row is what it shows and who sets it:

| State | Set by | The feature shows |
|---|---|---|
| `planned` · needs a decision | `/scope` | one box: `Design it (spec): /architect <feature>` |
| `in-progress` (designed) | **`/architect` at spec capture** | `Design it` ticked; spec linked; `Build it: /develop <feature>` plus 2 to 5 milestones; the tier's closing boxes (`Verify it` Alpha+, `Test it` Beta+, `Review it` and `Document it` GA); any surfaced follow up enrolled |
| `in-progress` (building) | `/develop` | milestone boxes tick one by one; code pointer filled |
| `in-progress` (verified) | `/check verify` | `Build it` and milestones ticked; `Verify it` ticked |
| `done` | **you, when you decide it is** (any skill sets it when you say so); `/sync` reconciles | boxes you ran ticked, skipped ones marked skipped; the tier's last stage (`Prototype` after `/develop`; `Alpha` after `/check verify`; `Beta` or `GA` after `/test`) is the suggested point to call it done; `/sync` captures conventions |

- **Next step** is always the first unticked box (a command or a tracked milestone).
- **needs a decision** means `/architect` is recommended first; otherwise go straight to `/develop` (or `/audit` for coding standards and tooling). The tag drops once the spec is captured.
- **Atomic build tasks live in the spec's `## Build plan`, not here**: the scope carries only the milestone rollup.
- **Status** moves from `planned` to `in-progress` to `done`, plus `existing` (built before this workflow) and `dropped` (removed from scope, kept for history).
- **Approach tag** beside a heading (for example `· Facade`) overrides the project default for that feature; no tag inherits it.
- **Workflow tier tag** beside a heading (for example `· Alpha`, `· Prototype`) sets that one feature's rigor above or below the project default; no tag inherits the default.
- **Workflow** (header line) is the project default for what runs after `/develop`: **Prototype** runs nothing extra (rely on develop's build time self check); **Alpha** runs `/check verify`; **Beta** runs `/check verify` then `/test`; **GA** adds a fresh model `/check review` then `/document`. A feature built on an unratified decision (an `Assumed` spec) stays flagged, but that never blocks `done`.
- **Pointer line** (`spec <n> · code in <path>`): the spec link added by `/architect`, and the code path added by `/develop`.
