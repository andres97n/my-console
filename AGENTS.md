# AGENTS.md

Canonical instructions for every AI agent (Claude Code, OpenCode/OMO, others) working in this repo. `CLAUDE.md` imports this file, so edit here only. Keep it under 150 lines: detail goes in the linked docs.

## Purpose

`my-console` is an application built from the `multirepo-final` boilerplate: a NestJS api and a Next.js web app sharing Zod contracts, on PostgreSQL, with auth. Scaffold record: [docs/adr/0001-scaffold-my-console.md](docs/adr/0001-scaffold-my-console.md).

## Read first

| Need                                             | Read                                                                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| How it fits together, stack, flows, modules      | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                                                                                              |
| Do and don't per area, live verification         | [docs/DEVELOPMENT-RULES.md](docs/DEVELOPMENT-RULES.md)                                                                                    |
| Workspace conventions (read before editing one)  | [apps/api](apps/api/AGENTS.md) · [apps/web](apps/web/AGENTS.md) · [contracts](packages/contracts/AGENTS.md) · [ui](packages/ui/AGENTS.md) |
| Why a decision was made                          | [docs/adr/README.md](docs/adr/README.md)                                                                                                  |
| Security policy, blocking severities, exceptions | [SECURITY.md](SECURITY.md)                                                                                                                |

## Layout

```
apps/api            NestJS 11 / Express 5 — controllers → services (where needed) → DB ports → one adapter
apps/web            Next.js 16 / React 19 — RSC, BFF route handlers, proxy.ts
packages/contracts  Zod 4 schemas + types: the single source of truth for HTTP shapes
packages/ui         Tailwind v4 tokens + accessible shadcn primitives
packages/config-*   shared tsconfig and ESLint presets (`bun lint` reads them)
modules.json        module manifest (paths, deps, env, requires/conflicts)
scripts/            modules, docs-check, CI glue, docker-smoke, perf/
docs/               adr/ · milestones/ · ARCHITECTURE · DEVELOPMENT-RULES · perf/
```

## Contract-first flow

1. Change the Zod schema in `packages/contracts` first, then `pnpm --filter @repo/contracts build`.
2. api: DTO via `createZodDto(Schema)`, response via `@ZodResponse(...)` (OpenAPI follows).
3. web: pass the schema to `apiGet` / `apiPost`; forms validate with the same schema.
4. Fix every type error the change caused. Never redefine a shape in api or web.

Data access goes through the `infra/database/core` ports (`Repository`, filters, pagination); see [Request flow](docs/ARCHITECTURE.md#request-flow).

## Modules

`db-postgres` (the DB engine) and `auth`, listed in `modules.json` with their paths, deps and env vars. Keep it current when you add or move files of a module; `pnpm modules:check` validates it (lint-staged runs it). Adding a feature: follow the [checklist](docs/ARCHITECTURE.md#adding-a-feature).

## Commands

```bash
pnpm install
pnpm dev                 # all apps (turbo); never start it from an agent to verify work
pnpm dev:db              # the database via compose.dev.yaml (PostgreSQL)
pnpm lint | typecheck | test | test:e2e | build   # lint and types run on Bun; build: env in apps/web/AGENTS.md#environment
pnpm test:coverage       # tests with coverage thresholds (what CI runs)
pnpm test:e2e:web        # Playwright on the production build
pnpm test:scripts        # node:test for scripts/
pnpm format              # bun fmt (reads prettier.config.mjs)
pnpm modules:check       # module manifest
pnpm docs:check          # links, anchors, pnpm scripts, env tables, ADR index
pnpm perf:check          # perf-budgets.json + generated lighthouserc files
pnpm docker:smoke        # build + run the stack, check it, tear down
pnpm --filter @repo/contracts build        # contracts build before consumers
pnpm --filter api db:generate | db:migrate # Postgres migrations (explicit step)
pnpm --filter api seed:admin               # first admin (auth)
node scripts/audit-gate.mjs                # pnpm audit + exception expiry
```

Real-database check: [Live verification](docs/DEVELOPMENT-RULES.md#live-verification). Perf commands: [README](README.md#performance-budgets).

## Rules for agents

1. Read the workspace `AGENTS.md` before you edit in it.
2. **Contract-first.** HTTP shapes live in `@repo/contracts` only.
3. Features use DB ports only. Driver imports (`drizzle-orm`, `pg`, …) stay in their adapter folder; `pnpm lint` enforces it.
4. A new module file or env var goes in its `modules.json` entry.
5. Gates: 0 lint warnings, strict typecheck, no `any`, coverage at or above thresholds (≥ 85% on `infra/database/**`), one test runner (Vitest; Playwright for web e2e).
6. Pin dependencies exactly. Never add a dependency for something a few lines can do.
7. Never log secrets: authorization headers, cookies, passwords and tokens are redacted.
8. Secure by default: controls are tunable through validated env, never switchable off.
9. **ADRs.** Write one (`/adr` skill, template `docs/adr/0000-template.md`) for a new dependency or tool, a security trade-off, a new `modules.json` module, a changed default, or any choice a later reader would question. A plain feature module needs no ADR unless it adds a dependency or a trade-off. Accepted ADRs are immutable: supersede, never rewrite.
10. **Docs.** Update the affected docs in the same change; `pnpm docs:check` must pass.
11. Commit or push only when the user asks. OpenCode users should deny both in their local `opencode.json` (it is per machine and not tracked).
12. **Base bugs.** If a bug comes from the boilerplate (not from this project's own code), tell the user and report it as an issue in `andres97n/multirepo-final`; fix it here only if they ask.

Per-area detail: [DEVELOPMENT-RULES.md](docs/DEVELOPMENT-RULES.md).

## Workflow

1. Implement the change, keeping every gate green.
2. Add a `CHANGELOG.md` entry. `package.json#boilerplate.version` is the boilerplate release it started from, not the app version.
3. Commit as `type(scope): summary`.
