# Verify: Stack and architecture · spec 0001 · updated 2026-12-17
_Steps derived from spec 0001 and the Feature 1 Done when contract. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [x] Open `http://localhost:5173` in a browser -> expect the Notifyeer page to render with API status `ok`, PostgreSQL `ok`, and RabbitMQ `ok` (proxied through Vite to `http://api:4000`) -> Done when: web app boots locally
- [x] Open `http://localhost:4000/docs` in a browser -> expect the Swagger UI OpenAPI page showing the `/health` endpoint -> Spec 0001 OpenAPI docs
- [x] Open `http://localhost:15672` (RabbitMQ management UI) and `http://localhost:8025` (Mailpit inbox UI) -> expect both dashboards to load -> Spec 0001 local dev UIs

## Commands
- [x] `pnpm build` -> exits `0` across `packages/shared`, `packages/db`, `apps/api`, `apps/worker`, and `apps/web` -> Done when: scaffold passes build
- [x] `docker compose config --quiet` -> exits `0` with no configuration errors -> Spec 0001 Docker Compose contract
- [x] `curl -sS http://localhost:4000/health` -> returns HTTP `200` with `{"service":"api","status":"ok","dependencies":{"postgres":"ok","rabbitmq":"ok"}}` -> Done when: API boots locally
- [x] `curl -sS http://localhost:4001/health` -> returns HTTP `200` with `{"service":"worker","status":"ok","dependencies":{"postgres":"ok","rabbitmq":"ok"}}` -> Done when: worker boots locally
- [x] `curl -sS http://localhost:5173/health` -> returns HTTP `200` with the proxied API readiness payload -> Spec 0001 Vite dev proxy

## Acceptance-criteria coverage
- Done when (stack recorded in spec) -> covered by Spec 0001 [index.md](index.md) · Done when (API, worker, and web boot locally) -> covered by live `/health`, `/docs`, and `http://localhost:5173` checks · Done when (passes build) -> covered by `pnpm build`
