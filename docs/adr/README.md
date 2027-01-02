# Architecture Decision Records

One file per decision, numbered in order. ADRs are immutable: to change a decision, write a new ADR that supersedes the old one and update only the `Status` / `Supersedes` lines of both (the `/adr` skill does this). New ADRs start from [0000-template.md](./0000-template.md).

`pnpm docs:check` fails if an ADR file is missing from this table.

| ADR                                      | Title                                       | Status   | Date       |
| ---------------------------------------- | ------------------------------------------- | -------- | ---------- |
| [0001](./0001-scaffold-my-console.md)    | Scaffold of my-console                      | Accepted | 2026-12-25 |
| [0002](./0002-adopt-bun-static-tools.md) | Adopt `bun fmt`, `bun lint` and `bun check` | Accepted | 2026-12-31 |
| [0003](./0003-neon-hosted-postgres.md)   | Neon as the hosted PostgreSQL               | Accepted | 2027-01-01 |
| [0004](./0004-postgres-18.md)            | PostgreSQL 18                               | Accepted | 2027-01-01 |
