# M03 — Update to boilerplate 2.0.0

| Field      | Value                                  |
| ---------- | -------------------------------------- |
| Status     | In progress                            |
| Depends on | M02                                    |
| ADR        | [ADR-0004](../adr/0004-postgres-18.md) |

## Goal

The project takes what `multirepo-final` released in 2.0.0: PostgreSQL 18 in the compose files.

## Scope

- `compose.dev.yaml`, `compose.yaml`: image and volume mount.
- `renovate.json`: the `postgres` and PGlite rules.
- `package.json#boilerplate.version` set to `2.0.0`, docs and CHANGELOG.
- Delete the local PostgreSQL 17 volume.

## Out of scope

- Application code, dependencies, the lockfile and Neon.
- The base's own ADR, milestone, plan and manifest entry.
- A project release.

## Tasks

- [ ] Apply the base diff to the compose files and `renovate.json`.
- [ ] Update `docs/ARCHITECTURE.md`, the boilerplate version and the CHANGELOG.
- [ ] Delete the 17 volume and start 18.

## Acceptance criteria

- **AC-M03.1** `pnpm dev:db` starts a server that reports 18, and `db:migrate` succeeds on it.
- **AC-M03.2** The Docker smoke test and the web e2e suite pass.
- **AC-M03.3** Format, lint, typecheck, tests, `test:scripts`, `modules:check` and `docs:check` pass.

## Verification

```bash
pnpm format:check && pnpm lint && pnpm typecheck
pnpm test:coverage && pnpm test:e2e
pnpm test:scripts && pnpm modules:check && pnpm docs:check
pnpm docker:smoke
pnpm test:e2e:web
pnpm dev:db
```
