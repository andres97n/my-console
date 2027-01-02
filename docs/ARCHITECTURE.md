# Architecture

How `my-console` fits together. Rules for changing it are in [DEVELOPMENT-RULES.md](./DEVELOPMENT-RULES.md); decisions are recorded in the [ADRs](./adr/README.md).

## Overview

```
            Browser
               │  (only an encrypted session cookie; never JWTs)
               ▼
   apps/web  (Next.js 16 — RSC + BFF route handlers + proxy.ts)
               │  Bearer access token + x-request-id
               ▼
   apps/api  (NestJS 11 — controllers → services (where needed) → ports)
               │
     infra/database/core (ports, DbError, pagination, filters)
               │
            postgres adapter
            (Drizzle)

   packages/contracts (Zod) ── used by api (validation + OpenAPI) and web (forms + types)
   packages/ui        (Tailwind v4 tokens + shadcn primitives) ── used by web
```

Principles:

- **Contract-first.** Any change to an HTTP shape starts in `packages/contracts`. The type errors it causes guide the rest of the change.
- **Ports and adapters only where they pay off.** That means the database layer. Elsewhere, Nest modules talk to each other directly.
- **Secure by default, tunable per project.** Validated env sets the parameters of each control, but defaults can never be switched off.

## Stack

| Area      | Choice                                                                                                         |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| Monorepo  | pnpm 11 workspace, Turborepo, Node ≥ 24, one TypeScript version, strict everywhere                             |
| API       | NestJS 11, Express 5, nestjs-zod, nestjs-pino, helmet, @nestjs/throttler, @nestjs/swagger, @nestjs/jwt, argon2 |
| Web       | Next.js 16 (App Router, RSC), React 19, jose (encrypted session cookie)                                        |
| Contracts | Zod 4, built with tsdown (ESM + CJS)                                                                           |
| UI        | Tailwind v4, Radix/shadcn, class-variance-authority, tailwind-merge, lucide-react                              |
| Data      | PostgreSQL 18, Drizzle + pg; PGlite in tests                                                                   |
| Quality   | Vitest + v8 coverage, Playwright, Bun 1.5 (lint, fmt, check), husky + lint-staged                              |
| Ops       | Docker multi-stage `turbo prune` images (distroless, non-root, HEALTHCHECK), GitHub Actions, Renovate, LHCI    |

Deliberately excluded: class-validator and class-transformer (Zod replaces them), passport (plain guards are enough), bcrypt (Argon2id), eslint-plugin-prettier (`bun fmt` runs on its own).

### Optional integrations (documented, not installed)

| Integration                  | Add it when                                                                |
| ---------------------------- | -------------------------------------------------------------------------- |
| TanStack Query               | client components need cached or mutating server state                     |
| next-intl                    | the app needs a second locale; add it before translated copy piles up      |
| Redis (throttling, cache)    | more than one api instance must share rate limits or the revocation cache  |
| OpenTelemetry                | logs with `requestId` are no longer enough to follow a request across hops |
| API latency smoke tests (CI) | `pnpm perf:api` numbers matter enough to gate on (it runs locally today)   |

Each one gets an ADR when it is added.

## Where things live

```
my-console/
├─ apps/
│  ├─ api/src/
│  │  ├─ main.ts               loads .env, validates config, boots, fatal handlers
│  │  ├─ app.module.ts         global pipe/serializer/filter/throttler + module wiring
│  │  ├─ configure-app.ts      prefix /api, URI versioning, request id, helmet, CORS, OpenAPI
│  │  ├─ config/               env.schema.ts (core + module fragments), validate-env, APP_CONFIG
│  │  ├─ common/               error-envelope filter, request-id middleware + AsyncLocalStorage
│  │  ├─ infra/logger/         nestjs-pino with redaction
│  │  ├─ infra/health/         GET /api/v1/health/live and /ready
│  │  ├─ infra/database/core/  ports (Repository, QueryTranslator, DatabaseHealth), DbErrors, contract suite
│  │  ├─ infra/database/postgres/  Drizzle adapter (schema/, PGlite helper, migrate.ts)
│  │  └─ modules/auth/         users, sessions, guards, postgres/ repos
│  │  (also: test/ e2e, migrations/, drizzle.config.ts, Dockerfile)
│  └─ web/src/
│     ├─ app/                  (public)/ · (auth)/login · (app)/dashboard · api/{health,auth/*}
│     ├─ proxy.ts              CSP nonce, request id, route protection + token refresh
│     └─ lib/                  env · api-client.server · session · csrf · csp
│     (also: e2e/ Playwright, Dockerfile)
├─ packages/
│  ├─ contracts/               Zod 4 schemas + types (single source of truth for HTTP shapes)
│  ├─ ui/                      Tailwind v4 tokens, dark mode, accessible shadcn primitives
│  ├─ config-typescript/       base · nest · next · library tsconfig presets
│  └─ config-eslint/           base · nest · next flat-config presets
├─ modules.json (+ schema)     module manifest
├─ perf-budgets.json (+ schema), lighthouserc{,.mobile}.json (generated)
├─ compose.dev.yaml · compose.yaml · docker/   dev DBs · prod-like stack · env templates, DB init
├─ scripts/                    modules, docs-check, ci-*, audit-gate, docker-smoke, perf/
├─ .github/workflows/ci.yml    calls the reusable workflows in platform-config (pinned by SHA)
├─ .security/exceptions.json · .gitleaks.toml · renovate.json
├─ .claude/skills/adr (OpenCode reads them natively; `opencode.json` is per machine)
└─ docs/                       adr/ · ARCHITECTURE · DEVELOPMENT-RULES · perf/
```

Per-workspace detail: [apps/api](../apps/api/AGENTS.md), [apps/web](../apps/web/AGENTS.md), [packages/contracts](../packages/contracts/AGENTS.md), [packages/ui](../packages/ui/AGENTS.md).

## Request flow

A server-rendered page that reads data:

1. **Browser → web.** `src/proxy.ts` runs for dynamic routes. It validates or generates `x-request-id`, builds the per-request CSP nonce and security headers, and checks the session cookie and refreshes the access token if needed.
2. **web → api.** A Server Component or route handler calls `apiGet` / `apiPost` from `src/lib/api-client.server.ts`. It sends `Authorization: Bearer <access token>` and `x-request-id` (plus the client IP as `x-forwarded-for` and its `user-agent` on login, refresh and logout), applies `API_TIMEOUT_MS`, and parses the response with the `@repo/contracts` schema. The browser never calls the api (`connect-src 'self'`).
3. **api middleware.** Request-id middleware stores the id in AsyncLocalStorage (every log line carries it), then helmet, CORS allowlist and the throttler run.
4. **Guards.** The global `JwtAuthGuard` verifies the JWT and checks the session is not revoked; `RolesGuard` checks `@Roles(...)`. `@Public()` opts a route out.
5. **Validation.** The global `ZodValidationPipe` validates body, query and params against DTOs built from contract schemas (`createZodDto`).
6. **Controller → service (only when there is logic beyond the port) → port.** Services and controllers depend on the `Repository` port from `infra/database/core`; filters and sort fields are whitelisted per repository. `UsersController` calls its repository port directly.
7. **Adapter → DB.** The active adapter translates the query, runs it and maps driver errors to `DbError`s.
   Records are never removed by `Repository.delete()`: it sets `recordStatus` to `deleted`, and the port ignores those records.
8. **Response.** Success bodies are the plain payload of the route's contract schema, with no wrapper: `@ZodResponse` serializes what the handler returns. A paginated list is `{ items, page, limit, total }` (the `paginated()` helper in `@repo/contracts`). The `successEnvelope()` helper (`{ data, meta? }`) exists in contracts, but no route uses it. Any error becomes `{ error: { code, message, details?, requestId } }` in `AllExceptionsFilter`: `DbNotFound` → 404, `DbConflict` → 409 with `details.field`, invalid input → 400, an oversized body → 413 `PAYLOAD_TOO_LARGE`, an unsupported body encoding → 415 `UNSUPPORTED_MEDIA_TYPE`, DB down → 503. Any other non-HTTP error is a logged 500 `INTERNAL`. A driver error never leaks.

## Contract-first flow

1. Add or change the schema in `packages/contracts/src/<name>/index.ts`; add the `tsdown.config.ts` entry and the `package.json` `exports` subpath for a new folder.
2. `pnpm --filter @repo/contracts build` — consumers read the built output, so type errors now show up in api and web.
3. **api:** `class XDto extends createZodDto(Schema) {}` for input, `@ZodResponse(...)` for output. OpenAPI comes from the same schemas.
4. **web:** pass the schema to `apiGet` / `apiPost`, and validate forms with it.
5. Fix every type error the change caused. Never redefine the shape in api or web.

## Auth flow

```
Browser            web (BFF)                         api
  │ POST /api/auth/login (form)
  ├──────────────▶ withCsrf: Origin / Sec-Fetch-Site
  │                POST /api/v1/auth/login ─────────▶ throttle per IP, lockout per account,
  │                                                   Argon2id verify, new session family
  │                ◀──────────────── access JWT (15 min) + opaque refresh token
  │ ◀── Set-Cookie: jose-encrypted {access, refresh}, httpOnly, Secure, SameSite=Lax
  │
  │ GET /dashboard
  ├──────────────▶ proxy.ts: decrypt cookie; access expires within skew?
  │                POST /api/v1/auth/refresh ───────▶ hash lookup, rotate (old revoked,
  │                                                   new token same family)
  │                ◀──────────────── new access + refresh
  │ ◀── re-encrypted cookie; page renders with apiGet(..., { token })
  │
  │ replay of a revoked refresh token (after the grace window)
  │                POST /api/v1/auth/refresh ───────▶ revoke the whole family → 401
  │ ◀── cookie cleared, redirect to /login
  │
  │ POST /api/auth/logout
  ├──────────────▶ withCsrf → POST /api/v1/auth/logout ─▶ revoke current session
  │ ◀── cookie cleared
```

- Access token: HS256 JWT, claims `sub`, `roles`, `sid`, 15 minutes.
- Refresh token: 256-bit opaque value, stored only as a SHA-256 hash; idle expiry 7 days, absolute 30 days per family.
- Lockout: 5 failures, then 60 s doubling to a 15 min cap; never permanent. Login errors are generic.
- RBAC: `user`, `admin`. The first admin comes from `pnpm --filter api seed:admin`.
- Key rotation for the cookie: `SESSION_SECRET_PREVIOUS` decrypts only.

## Modules

`modules.json` records the two modules of this project, `db-postgres` and `auth`, with their paths, dependencies, env vars and scripts. `pnpm modules:check` validates it (lint-staged runs it). The selection was fixed at scaffold time ([ADR-0001](./adr/0001-scaffold-my-console.md)).

### Adding a feature

Checklist for a new feature:

1. Contract first: schemas in `packages/contracts/src/<name>/`, then `pnpm --filter @repo/contracts build`.
2. Repository port in `apps/api/src/modules/<name>/<name>.repository.ts` (abstract class; adapters map driver errors to `DbError`s).
3. The adapter goes in `modules/<name>/postgres/`. The lint config allows driver imports only there.
4. Bind the adapter to the port in the feature module and import that module in `app.module.ts`.
5. Postgres tables: export them from `src/infra/database/postgres/schema/`, then run the api `db:generate` and `db:migrate` scripts.
6. Vitest: add the new `src/modules/<name>/**` glob to the coverage `include` in `apps/api/vitest.config.mts`.
7. Tests: a repository spec (see [apps/api](../apps/api/AGENTS.md#database-rules)) and an e2e spec in `apps/api/test/`.
8. Docs: nested `AGENTS.md` and env rows; an ADR only if it adds a dependency or a trade-off.

## Key behaviours

- **Config.** Env is validated with Zod at boot (api) and at boot and `next build` (web). Production rejects weak or example secrets, missing required vars and `CORS_ORIGIN=*`. Variables: [api](../apps/api/AGENTS.md#environment), [web](../apps/web/AGENTS.md#environment).
- **Errors.** One error envelope everywhere (see [Request flow](#request-flow)).
- **Observability.** `x-request-id` is validated or generated, propagated web → api and echoed back. Web and api share one rule from `@repo/contracts` (`REQUEST_ID_PATTERN`: 1-64 chars of `[A-Za-z0-9._-]`), so an external trace id survives the round trip. Logs are JSON lines with `requestId`; the guard binds `userId` to every later line of the request. Authorization headers, cookies, `x-api-key`, passwords, password and token hashes, tokens, secrets and DB URIs are redacted, at the top level and up to two levels deep. `/api/v1/health/live` checks only the process; `/api/v1/health/ready` checks PostgreSQL. The web health route is `/api/health`.
- **Data access.** Features use the core ports only. Filters accept whitelisted fields and the operators `eq ne in gt gte lt lte contains`; `contains` input is escaped. Every adapter passes the shared repository contract suite. Postgres migrations run only through explicit commands, never on boot.
- **Web security.** Security headers everywhere. CSP with nonces on dynamic routes and a tested nonce-less policy on static routes. No `NEXT_PUBLIC_*` variables.
- **Containers.** `turbo prune` multi-stage builds onto a distroless, non-root runtime with `HEALTHCHECK`; base images pinned by digest; DB users are least-privilege.
- **Performance.** `perf-budgets.json` budgets first-load JS per route, Lighthouse scores (median of 3) and image sizes, from the measured [baseline](./perf/baseline.md). Budgets can be raised, never removed or zeroed.
- **Supply chain.** Exact pins, pnpm `minimumReleaseAge`, opt-in install scripts. CI runs gitleaks, CodeQL, `pnpm audit` (with expiring exceptions) and dependency-review; actions are pinned by SHA with least-privilege permissions. See [SECURITY.md](../SECURITY.md).
