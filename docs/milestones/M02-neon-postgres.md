# M02 — Neon as the hosted PostgreSQL

| Field      | Value                                           |
| ---------- | ----------------------------------------------- |
| Status     | Done                                            |
| Depends on | —                                               |
| ADR        | [ADR-0003](../adr/0003-neon-hosted-postgres.md) |

## Goal

The api runs against the Neon database with the current Drizzle and `pg` adapter.

## Scope

- A PostgreSQL 18 Neon project and a least-privilege `app` role.
- Local `apps/api/.env` on the pooled URL; migrations and the first admin applied.
- A note in `apps/api/AGENTS.md` and a CHANGELOG entry.

## Out of scope

- Application code, dependencies, `drizzle.config.ts` and `modules.json`.
- `compose.yaml`, CI and production deployment.
- Moving the compose files to PostgreSQL 18 ([multirepo-final#84](https://github.com/andres97n/multirepo-final/issues/84)).
- Neon Auth, Functions, Storage and branching.

## Tasks

- [x] Document the Neon connection in `apps/api/AGENTS.md` and the CHANGELOG.
- [x] Choose the version: keep the Neon project on PostgreSQL 18.
- [x] Create the `app` role with SQL (manual password).
- [x] Set the pooled `DATABASE_URL` in `apps/api/.env` (manual).
- [x] Run `db:migrate` on the direct URL, then `seed:admin`.

## Acceptance criteria

- **AC-M02.1** `pnpm --filter api db:migrate` succeeds against Neon.
- **AC-M02.2** `GET /api/v1/health/ready` returns 200 and login works.
- **AC-M02.3** The first request after more than 5 idle minutes succeeds.
- **AC-M02.4** `pnpm docs:check` passes.

## Verification

```bash
pnpm --filter api db:migrate
pnpm --filter api seed:admin
pnpm docs:check
```
