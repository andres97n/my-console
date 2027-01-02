# ADR-0003 — Neon as the hosted PostgreSQL

- Status: Accepted
- Date: 2027-01-01
- Supersedes: — / Superseded-by: —

## Context

The project needs a hosted PostgreSQL. A Neon project, `my-console-project` (AWS `us-east-1`), exists but the repo does not use it yet. The api is a long-running NestJS server that reaches the database with Drizzle on `pg`, behind the `infra/database/core` ports. Work tracked in [M02](../milestones/M02-neon-postgres.md).

## Decision

- Neon only hosts the database. Tables stay Drizzle `pgTable` definitions, migrations stay `db:generate` and `db:migrate`, and the driver stays `pg`. No Neon library is added.
- The app connects through the pooled host (`-pooler`) with `sslmode=verify-full`. Migrations use the direct host, set in `DATABASE_URL` for that command only.
- The app role is created with SQL, with the grants of `docker/postgres/init/01-app-role.sh`. Roles made in the Neon console join `neon_superuser`.
- The Neon project runs PostgreSQL 18, the version of PGlite in tests. The compose files stay on 17 until this project takes the boilerplate change ([multirepo-final#84](https://github.com/andres97n/multirepo-final/issues/84)).
- Local development (`compose.dev.yaml`) and tests (PGlite, Docker) do not change.

## Alternatives

- **`@neondatabase/serverless`.** Built for serverless and edge runtimes; a server that keeps a TCP pool gains nothing from it.
- **Neon Auth.** The project already has its own auth module.
- **A second env var for the direct URL.** It would save typing on migrations and add a variable to validate, document and keep in `modules.json`.

## Consequences

- No application code or dependency changes. Leaving Neon means changing `DATABASE_URL`.
- The first query after the compute suspends waits for it to start, within `POSTGRES_TIMEOUT_MS` (3000).
- Running a migration needs the direct URL by hand.
- While compose runs 17, code must not depend on features that only 18 has.
- The database is reachable from the public internet; the role password and TLS protect it.
