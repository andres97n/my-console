# ADR-0004 — PostgreSQL 18

- Status: Accepted
- Date: 2027-01-01
- Supersedes: — / Superseded-by: —

## Context

`multirepo-final` 2.0.0 moves its compose files from PostgreSQL 17 to 18 ([multirepo-final#84](https://github.com/andres97n/multirepo-final/issues/84)). PGlite in the tests and the Neon project ([ADR-0003](./0003-neon-hosted-postgres.md)) already run 18, so only local development and the compose stack were behind. Work tracked in [M03](../milestones/M03-boilerplate-2.0.0.md).

## Decision

- `compose.dev.yaml` and `compose.yaml` run `postgres:18`, pinned to the digest the boilerplate uses.
- The data volume mounts at `/var/lib/postgresql`, because the 18 image moved its data directory.
- Renovate allows `postgres` below 19. PGlite stays below 0.6, which is PostgreSQL 19.

## Alternatives

- **Stay on 17.** Development would keep a different major from tests and hosting.

## Consequences

- Tests, development, the compose stack and Neon run the same major.
- Breaking for existing installs: a 17 volume does not start on 18. Dump and restore it, or delete it.
