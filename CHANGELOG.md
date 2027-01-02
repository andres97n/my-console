# Changelog

All notable changes to this project. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [SemVer](https://semver.org/).

## [0.2.2] - 2027-01-01

Hosted PostgreSQL on Neon; documentation only.

### Release

- 19:41: version 0.2.2 prepared; tag `v0.2.2` follows the merge into `main` (1001040).

Update from `multirepo-final` 1.4.2 to 2.0.0 ([M03](docs/milestones/M03-boilerplate-2.0.0.md)). Breaking for existing installs: a 17 data volume does not start on 18.

### Changed

- Documented a local-only test admin for agents, kept in the untracked `apps/api/.env.seed.local` (`apps/api/AGENTS.md`).
- The compose files run PostgreSQL 18 and mount the volume at `/var/lib/postgresql` ([ADR-0004](docs/adr/0004-postgres-18.md)). To keep the development data, dump **before** you pull this change:

  ```bash
  docker compose -f compose.dev.yaml up -d --wait postgres
  docker compose -f compose.dev.yaml exec postgres pg_dump -U postgres -d app -Fc -f /tmp/app.dump
  docker compose -f compose.dev.yaml cp postgres:/tmp/app.dump ./app.dump
  ```

  Remove the old volume (this deletes its data). For development it is `my-console_postgres-data`; `docker volume ls` shows it:

  ```bash
  docker compose -f compose.dev.yaml down
  docker volume rm my-console_postgres-data
  ```

  Pull the change, then start 18. To restore, wait until `pg_isready -h 127.0.0.1` succeeds inside the container, then:

  ```bash
  docker compose -f compose.dev.yaml up -d --wait postgres
  docker compose -f compose.dev.yaml cp ./app.dump postgres:/tmp/app.dump
  docker compose -f compose.dev.yaml exec postgres pg_restore -U postgres -d app --exit-on-error /tmp/app.dump
  ```

  The dump covers the `app` database only. In Git Bash, set `MSYS_NO_PATHCONV=1` first. To discard the data instead, skip the dump and the restore. The prod-like stack keeps its own volume, `my-console-stack_postgres-data`: same steps with `-f compose.yaml`.

## [0.2.2] - 2027-01-01

Hosted PostgreSQL on Neon; documentation only.

### Release

- 19:41: version 0.2.2 prepared; tag `v0.2.2` follows the merge into `main` (1001040).

### Added

- Documented how to run the api against Neon as hosted PostgreSQL; no code or dependency change ([ADR-0003](docs/adr/0003-neon-hosted-postgres.md), [M02](docs/milestones/M02-neon-postgres.md); 1001040).

## [0.2.1] - 2026-12-31

Update from `multirepo-final` 1.4.1 to 1.4.2.

### Release

- 14:09: version 0.2.1 prepared; tag `v0.2.1` follows the merge into `main` (5bad7d0).

### Changed

- `pnpm lint` now rejects a driver loaded with `import()` outside its adapter folder; before, only static imports were caught (5bad7d0).

## [0.2.0] - 2026-12-31

Update from `multirepo-final` 1.2.2 to 1.4.1 ([M01](docs/milestones/M01-boilerplate-1.4.1.md)). Run `pnpm install` after pulling.

### Release

- 13:00: released as `v0.2.0`, published to `develop` and `main` through pull requests with CI green (25e4f1a).

### Security

- `minimatch` moves to 11.0.25 and `ws` to 8.23.4 (GHSA-p9q2-3w37-w9wr, GHSA-8862-65x6-997w; b8db43a).

### Changed

- Format, lint and typecheck run on Bun 1.5.0 with the same rules; unused `prettier`, `eslint` and `typescript` entries are removed ([ADR-0002](docs/adr/0002-adopt-bun-static-tools.md); 6f8c5c8).
- The JWT issuer and audience are now `my-console-api` and `my-console-web`. Earlier access tokens are rejected; update `JWT_ISSUER` / `JWT_AUDIENCE` if your env sets the old values (12bac9c).

## [0.1.0] - 2026-12-25

### Release

- 21:10: tagged `v0.1.0`. `develop` and `main` published through pull requests with CI green; the repository is now public so CodeQL and dependency review can run (dd67997).

### Changed

- Removed the boilerplate history (ADRs, changelog, FORKING.md, scaffold skill) and aligned the docs with the project; the scaffold ADR is now ADR-0001 (e3284e3).

### Added

- Project created from the `multirepo-final` 1.2.2 boilerplate with PostgreSQL and auth ([ADR-0001](docs/adr/0001-scaffold-my-console.md)).
