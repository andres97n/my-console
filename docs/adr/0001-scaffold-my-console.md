# ADR-0001 — Scaffold of my-console

- Status: Accepted
- Date: 2026-12-25
- Supersedes: — / Superseded-by: —

## Context

`my-console` starts from `multirepo-final` 1.2.2 and needs PostgreSQL and local user accounts.

## Decision

- Modules: `db-postgres` and `auth`. `db-mongo` was pruned with `pnpm modules:apply --db=postgres`.
- Ports: api 3001, web 3000, PostgreSQL 5432. Web and CORS origin `http://localhost:3000`.
- CI: the module matrix jobs are removed. Hosting is not decided.
- Pinned versions: Node 24, pnpm 11.28.13, TypeScript 6.0.3, NestJS 11.2.12, Next.js 16.4.6, React 19.3.1, Zod 4.6.7, Drizzle ORM 0.45.4, drizzle-kit 0.31.11, pg 8.23.1, argon2 0.45.2, jose 6.2.18.

## Alternatives

MongoDB (the base default) and dropping `auth`: not chosen.

## Consequences

- There is no MongoDB adapter; switching engines means writing one.
- The base's PRD, plan, milestones, live checks and module matrix are removed from this project.
