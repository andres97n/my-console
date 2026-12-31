# Development rules

Do and don't, per area. The short list is in [AGENTS.md](../AGENTS.md#rules-for-agents); this file gives the detail. How the parts fit is in [ARCHITECTURE.md](./ARCHITECTURE.md). Workspace how-tos are in each workspace's `AGENTS.md`.

## General

- **Do** keep every gate green on each commit: `pnpm lint`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm build`.
- **Do** keep `modules.json` current (module paths, deps and env), then run `pnpm modules:check`.
- **Don't** start dev servers or watchers by hand to verify something; use the tests, `pnpm docker:smoke` or a [live check](#live-verification).
- **Don't** commit or push unless the user asks.

## api

- **Do** build DTOs from contract schemas (`createZodDto`) and annotate responses with `@ZodResponse`.
- **Do** throw Nest HTTP exceptions or `DbError`s; the global filter turns them into the envelope.
- **Do** add new env vars to a Zod fragment, `.env.example` and the [Environment](../apps/api/AGENTS.md#environment) table together.
- **Do** mark public routes with `@Public()` and admin routes with `@Roles('admin')`.
- **Don't** read `process.env` in app code; inject `APP_CONFIG`. Only `src/config/` and the standalone CLIs (`migrate.ts`, `seed-admin.ts`) read it.
- **Don't** import `passport`, `class-validator`, `class-transformer` or `bcrypt`.

## web

- **Do** fetch data server-side with `apiGet` / `apiPost` and a contract schema.
- **Do** wrap cookie-authenticated mutating route handlers in `withCsrf` and register them in the handler test.
- **Do** add a new static page to the `src/proxy.ts` matcher exclusions and confirm it stays ○ in the build output.
- **Do** read env only through `src/lib/env.ts`.
- **Don't** call the api from client components, add `NEXT_PUBLIC_*` variables, or put tokens anywhere but the encrypted cookie.
- **Don't** add `unsafe-eval` or loosen the CSP to fix a violation; find the inline script or eval source instead.

## contracts

- **Do** define every HTTP request and response shape here first, with colocated tests.
- **Do** add a `tsdown.config.ts` entry and an `exports` subpath for a new folder; `pnpm --filter @repo/contracts check:exports` must pass.
- **Don't** import from api or web, or re-export a module (`auth`) from `src/index.ts`.

## ui

- **Do** keep primitives generic and unbranded, styled only with tokens (no raw colors).
- **Do** give every primitive a test with a zero-violation axe check.
- **Don't** import Next.js or any app framework; business components stay in `apps/web`.

## db

- **Do** depend on the `infra/database/core` ports only; driver imports (`drizzle-orm`, `pg`, …) stay inside their adapter folder (`pnpm lint` enforces it).
- **Do** whitelist filter and sort fields per repository and run the shared repository contract suite for each adapter.
- **Do** keep coverage ≥ 85% on `infra/database/**`.
- **Do** generate Postgres migrations with `pnpm --filter api db:generate` and apply them with `pnpm --filter api db:migrate`.
- **Don't** run migrations on boot.
- **Don't** add a second database engine without an ADR.

## Security

- **Do** make new controls configurable through validated env, with safe defaults.
- **Don't** add a switch that turns a default protection off (helmet, CSP, CSRF, throttling, lockout, redaction, production secret rules).
- **Don't** log secrets: authorization headers, cookies, passwords and tokens. Log `userId` or a hashed email instead.
- **Don't** commit real secrets. Example values must look like examples; production rejects them.
- **Do** record an accepted finding in `.security/exceptions.json` with an expiry (see [SECURITY.md](../SECURITY.md#exceptions)).

## Tests

- **Do** use Vitest (unit, integration, api e2e with supertest) and Playwright (web e2e); no other runner.
- **Do** keep 0 lint warnings, strict typecheck and no `any`.
- **Do** pass `--no-script` when you call `bun fmt`, `bun lint` or `bun check` directly: without it Bun runs the `package.json` script of that name. `bun test` and `bun install` are not used here.
- **Do** stay at or above the coverage thresholds in each workspace's vitest config (`pnpm test:coverage` is what CI runs).
- **Do** use PGlite in unit and e2e tests; prove real engines with a [live check](#live-verification).
- **Do** let the pre-commit hook run (husky + lint-staged: `bun fmt`, `bun lint`, `modules:check`, `docs:check`). Never use `--no-verify`.
- **Don't** use `test.only`, `test.skip` or `waitForTimeout` in Playwright specs.

## Docs

- **Do** update docs in the same PR as the change: the workspace `AGENTS.md`, env tables, README scripts.
- **Do** run `pnpm docs:check` (links, anchors, `pnpm` scripts, env tables, ADR index). CI and the pre-commit hook run it too.
- **Do** write an ADR for a non-trivial decision: a new dependency or tool, a security trade-off, a new module, a changed default, or anything a later reader would ask "why?" about. Use the `/adr` skill.
- **Don't** rewrite an accepted ADR. Supersede it with a new one and update only the status lines.
- **Don't** put secrets, personal paths or local tool-state folders in docs.
- **Do** keep the root `AGENTS.md` under 150 lines; put detail here or in the workspace `AGENTS.md` and link to it.

## Deps

- **Do** pin versions exactly; pnpm `minimumReleaseAge` blocks fresh releases.
- **Don't** add a dependency for something a few lines can do.
- **Don't** enable install scripts unless the package needs them (`allowBuilds` in `pnpm-workspace.yaml`).
- **Do** let Renovate propose upgrades (preset in platform-config); hold a package back only in `renovate.json` `packageRules`.

## Live verification

Anything that needs a running process or a real DB goes through `pnpm docker:smoke` (needs Docker), never a dev server or watcher started by hand.
