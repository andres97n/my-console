# apps/api

NestJS 11 / Express 5 API. It owns validated config, contract-based validation, a
uniform error envelope, request ids, redacted pino logs, baseline security
middleware, the database ports + one engine adapter, and the `auth` module.

Repo-wide rules (contract-first, DB ports, gates, no `any`, never log secrets) live
in the root [`AGENTS.md`](../../AGENTS.md#rules-for-agents) and
[`docs/DEVELOPMENT-RULES.md`](../../docs/DEVELOPMENT-RULES.md); this file holds only
api conventions.

## Folder roles

- `src/main.ts` — loads `.env`, validates config (exits 1 listing invalid vars),
  boots, and installs fatal `unhandledRejection`/`uncaughtException` handlers.
- `src/app.module.ts` — global `ZodValidationPipe`, `ZodSerializerInterceptor`,
  `AllExceptionsFilter` and `ThrottlerGuard`.
- `src/configure-app.ts` — `configureApp(app)`: prefix `api`, URI versioning,
  request-id middleware, helmet, CORS, `trust proxy`, OpenAPI. Shared by
  `main.ts` and the e2e helper (`test/helpers.ts`) so tests use the real wiring.
- `src/config/` — `env.schema.ts` (Zod schema from core + module fragments,
  production rules), `validate-env.ts`, `config.module.ts` (`APP_CONFIG`
  provider) and `app-config.ts`.
- `src/common/` — `filters/` (error envelope), `middleware/` (request id),
  `request-id.ts` and `request-context.ts` (AsyncLocalStorage).
- `src/infra/logger/` — nestjs-pino options (redaction, serializers).
- `src/infra/health/` — `GET /api/v1/health/live` (process only) and
  `GET /api/v1/health/ready` (aggregates `DATABASE_HEALTH`: 200 ok / 503 down).
- `src/infra/database/core/` — ports (`Repository`, `QueryTranslator`,
  `DatabaseHealth`), `DbError`s and the reusable contract suite
  (`testing/repository.contract.ts`). No driver imports allowed here.
- `src/infra/database/postgres/` — `PostgresDatabaseModule.forRoot()` (`DATABASE_URL`, `POSTGRES_*`),
  `PostgresRepository`, `PostgresQueryTranslator`, health indicator, `schema/`
  (`baseColumns`), `drizzle.config.ts` + `migrations/`. The only place `drizzle-orm`,
  `pg` and `@electric-sql/pglite` may be imported.
- `test/` — e2e specs (supertest); `test/helpers.ts` builds the app. The engine's global setup provides the database (Postgres in Docker).

## How to add a config fragment

1. Add a Zod object fragment to `env.schema.ts` (core) or a new module fragment
   file, and merge it into `envSchema`. Production rules (`CORS_ORIGIN != "*"`,
   secrets >= 32 chars and not example values) live in the `superRefine`.
2. Pass the fragment to the schema builder so `AppConfig` exposes the parsed value.
3. Document the variable (with a comment) in `.env.example` and add a row to
   [Environment](#environment). `pnpm docs:check` fails until both match the schema.

## How to add a DTO from a contract schema

1. Define the shape in `packages/contracts` first (contract-first rule).
2. In the controller, build the DTO with `class XDto extends createZodDto(Schema) {}`
   and annotate the endpoint with `@ZodResponse(...)`. The global
   `ZodValidationPipe` validates any `@Body()/@Query()/@Param()` typed with a
   Zod DTO, and `@ZodResponse` drives response serialization + OpenAPI.

## Database rules

- Features depend on `infra/database/core` ports only; throw/catch `DbError`s, never driver errors.
- Every table or collection carries `recordStatus` (`active` / `inactive` / `deleted`): spread `baseColumns`; it also gives it `createdAt` / `updatedAt`. `delete()` is a logical delete, `setStatus()` toggles `active` / `inactive`, and unique values of deleted records stay taken. A query that bypasses the port must exclude `deleted` itself.
- New repository: extend `PostgresRepository`, pass its field whitelist. Non-whitelisted filter/sort fields are 400.
- `runRepositoryContract` (`infra/database/core/testing/repository.contract.ts`) proves that an adapter of the core `Repository` port behaves correctly, using its own sample entity (`Widget`). A feature repository tests its own adapters with its own spec, as auth does (`modules/auth/postgres/*.spec.ts`).
- Local DB: `pnpm dev:db` starts PostgreSQL via compose.dev.yaml. Tests use PGlite.
- Test user (local DB only): `apps/api/.env.seed.local` (untracked) holds the local `DATABASE_URL` and the admin's `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. `apps/api/.env` may point at Neon, so load that file into the shell (`set -a; . apps/api/.env.seed.local; set +a`) before you run the api or `seed:admin`; run `seed:admin` again after recreating the volume. If the file is missing, create it with a random password. Never print the password.
- Postgres repositories: extend `PostgresRepository(db, table, fields)` with a table that
  spreads `baseColumns`; name unique constraints `<table>_<column>_unique` so conflicts
  report the field. Tests run the contract on PGlite (`testing/pglite.ts`).
- Postgres migrations are explicit: edit `src/infra/database/postgres/schema/`, then
  `pnpm --filter api db:generate` and `pnpm --filter api db:migrate` (never on boot).
  Local Postgres: `docker compose -f compose.dev.yaml up -d --wait postgres`; the app
  connects as the non-superuser `app` role (`docker/postgres/init/01-app-role.sh`).
  On Postgres, the e2e global setup (`test/global-setup-postgres.ts`, enabled in
  `vitest.e2e.config.mts`) uses its own Compose project `api-e2e` on port 5435 and
  starts with `down -v`: do not run two Postgres e2e runs on one machine at once.
- Real-DB proof (image, migrations, health): `pnpm docker:smoke`.

## Docker image

`Dockerfile` (build from the repo root: `docker build -f apps/api/Dockerfile .`):

1. `pruner` — `turbo prune api --docker`.
2. `deps` — `pnpm fetch` + `pnpm install --offline --frozen-lockfile` on the pruned manifests (store cache mount).
3. `build` — `turbo run build --filter=api`, then `pnpm --filter=api deploy --prod --legacy /prod/api` (`package.json#files` = `dist`, `migrations`).
4. `runtime` — `gcr.io/distroless/nodejs24-debian13:nonroot` by digest, with Debian's unused `libssl3t64` deleted (node bundles its own OpenSSL): no shell or package manager, `node` only at `/nodejs/bin/node` (not on `PATH`), `USER 65532`, `HEALTHCHECK` on `/api/v1/health/live`, `CMD ["dist/main.js"]`.

Database credentials in Docker come from gitignored `docker/postgres.env` (template `*.env.example`). `docker/postgres/init/01-app-role.sh` creates the `app` role (NOSUPERUSER, password from `APP_DB_PASSWORD`, set to `app` in `compose.dev.yaml` for local dev). The password in `DATABASE_URL` must match. The migrator masks `//user:pass@` in its error output.

Postgres migrations in a container: `docker compose run --rm api dist/infra/database/postgres/migrate.js` (`migrate.ts`, explicit deploy step; the image entrypoint is node, so pass only the script). Shutdown logs `shutting down (SIGTERM)` after the DB connections close (`infra/logger/logger.module.ts`).

## Auth module

`src/modules/auth/`. Local email + password login, Argon2id, 15-min HS256 access JWT, rotating refresh sessions with reuse detection, progressive lockout, RBAC (`user`, `admin`).

- **Endpoints** (`/api/v1`): `POST auth/login`, `POST auth/refresh`, `POST auth/logout`, `GET auth/me`, `GET users` (admin; paginated, filters `email` contains, `role` eq, `status` eq).
- **Protected by default.** A global `JwtAuthGuard` + `RolesGuard` guard every route.
  - Public route: add `@Public()` from `src/common/public.decorator.ts` (method or class).
  - Role-restricted route: add `@Roles('admin')` from `modules/auth/roles.decorator.ts`.
  - Current user: `@CurrentUser()` gives `{ id, roles, sid }`.
- **Repositories:** `UsersRepository` / `SessionsRepository` are abstract ports; Postgres adapters live under `modules/auth/postgres` and bind via `postgresAuthProviders` in `AuthModule`. Add new repository methods to the adapter and to `testing/auth-repositories.contract.ts`.
- **Env** (`auth.env.ts`, block in `.env.example`): `JWT_ACCESS_SECRET` (required in production), `JWT_*`, `REFRESH_*`, `ARGON2_*`, `LOCKOUT_*`, `AUTH_REVOCATION_CACHE_TTL_SECONDS`, `LOGIN_THROTTLE_*`, `SESSION_CLEANUP_INTERVAL_MINUTES`.
- **First admin:** `pnpm --filter api seed:admin` (reads `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` or prompts). Idempotent; never changes an existing password.
- **Disabling a user:** set `status` and call `sessions.revokeAllForUser(userId, now)` in the same operation. `JwtAuthGuard` checks the session, not the user's status, so without the revoke an access token keeps working until it expires (15 min) plus `AUTH_REVOCATION_CACHE_TTL_SECONDS`. Refresh and both grace-replay paths already reject non-active users.
- **Session cleanup:** an interval in `AuthModule` calls `deleteExpired`; run `deleteExpired` from a script if you disable it.
- **Postgres:** `users`/`sessions` tables are in `schema/index.ts`; apply `migrations/` with `db:migrate`.
- **Tests:** `test/auth-postgres.e2e-spec.ts` (PGlite) runs the suite `test/auth-suite.ts`. Never log passwords or tokens; log `userId` or a hashed email.

## Environment

Read once at boot by `src/config/env.schema.ts` (core) and the module fragments
`postgres.env.ts`, `auth.env.ts`. Production rejects a missing
required var, weak or example `*_SECRET` values and `CORS_ORIGIN=*`. Compose uses
the same keys from `docker/api.env`.

| Var                                 | Default                 | Module      | Purpose                                                             |
| ----------------------------------- | ----------------------- | ----------- | ------------------------------------------------------------------- |
| `NODE_ENV`                          | `development`           | core        | `development`, `test` or `production`                               |
| `PORT`                              | `3001`                  | core        | HTTP port                                                           |
| `TRUST_PROXY`                       | `0`                     | core        | Express trust-proxy hop count; the examples set `1` for the BFF hop |
| `CORS_ORIGIN`                       | `http://localhost:3000` | core        | comma-separated allowlist; never `*` in production                  |
| `THROTTLE_TTL_MS`                   | `60000`                 | core        | rate-limit window                                                   |
| `THROTTLE_LIMIT`                    | `100`                   | core        | requests per window per IP                                          |
| `LOG_LEVEL`                         | `info`                  | core        | pino level                                                          |
| `API_DOCS_ENABLED`                  | `false`                 | core        | serve `/api/docs` in production (always on elsewhere)               |
| `DATABASE_URL`                      | required in production  | db-postgres | `postgres://` URL of the non-superuser `app` role                   |
| `POSTGRES_POOL_MAX`                 | `10`                    | db-postgres | pool size                                                           |
| `POSTGRES_TIMEOUT_MS`               | `3000`                  | db-postgres | connect and readiness timeout                                       |
| `POSTGRES_IDLE_TIMEOUT_MS`          | `30000`                 | db-postgres | idle client timeout                                                 |
| `JWT_ACCESS_SECRET`                 | required in production  | auth        | HMAC key for access JWTs (>= 32 bytes)                              |
| `JWT_ISSUER`                        | `my-console-api`        | auth        | `iss` claim                                                         |
| `JWT_AUDIENCE`                      | `my-console-web`        | auth        | `aud` claim                                                         |
| `JWT_ACCESS_TTL_SECONDS`            | `900`                   | auth        | access token lifetime                                               |
| `REFRESH_IDLE_TTL_DAYS`             | `7`                     | auth        | session expiry after last use                                       |
| `REFRESH_FAMILY_TTL_DAYS`           | `30`                    | auth        | absolute session limit                                              |
| `REFRESH_GRACE_SECONDS`             | `10`                    | auth        | post-rotation replay grace (max 10)                                 |
| `ARGON2_MEMORY_COST`                | `19456`                 | auth        | Argon2id memory (KiB)                                               |
| `ARGON2_TIME_COST`                  | `2`                     | auth        | Argon2id iterations                                                 |
| `ARGON2_PARALLELISM`                | `1`                     | auth        | Argon2id lanes                                                      |
| `LOCKOUT_THRESHOLD`                 | `5`                     | auth        | failed logins before a lock                                         |
| `LOCKOUT_BASE_SECONDS`              | `60`                    | auth        | first lock length (doubles)                                         |
| `LOCKOUT_MAX_SECONDS`               | `900`                   | auth        | lock length cap                                                     |
| `AUTH_REVOCATION_CACHE_TTL_SECONDS` | `15`                    | auth        | revocation cache TTL (0 disables, max 30)                           |
| `LOGIN_THROTTLE_LIMIT`              | `10`                    | auth        | `POST /auth/login` requests per window per IP                       |
| `LOGIN_THROTTLE_TTL_MS`             | `60000`                 | auth        | login throttle window                                               |
| `SESSION_CLEANUP_INTERVAL_MINUTES`  | `60`                    | auth        | expired-session cleanup interval                                    |
| `SEED_ADMIN_EMAIL`                  | unset (prompts)         | auth        | `seed:admin` email                                                  |
| `SEED_ADMIN_PASSWORD`               | unset (prompts)         | auth        | `seed:admin` password; never keep a real one in a file              |

### Neon (hosted PostgreSQL)

Neon only hosts the database. The adapter stays Drizzle on `pg` ([ADR-0003](../../docs/adr/0003-neon-hosted-postgres.md)); no Neon library is used.

- `DATABASE_URL` uses the pooled host (`-pooler` in the hostname) with `sslmode=verify-full`.
- Migrations: set `DATABASE_URL` in the shell to the direct host (no `-pooler`) for that command only, then run `pnpm --filter api db:migrate`.
- `seed:admin` does not load `.env` (only `main.ts` does): set `DATABASE_URL` in the shell for it too.
- Create the `app` role with SQL, not the Neon console (console roles join `neon_superuser`), with the grants in `docker/postgres/init/01-app-role.sh`.
- Local development and tests do not use Neon.

## Local conventions

- Redacted log keys (`REDACT_PATHS` in `src/infra/logger/logger.module.ts`):
  `authorization`, `cookie`, `set-cookie`, `x-api-key`; `password`,
  `passwordHash`, `token`, `tokenHash`, `refreshToken`, `accessToken` at the top
  level and depth 1-2; `JWT_ACCESS_SECRET`, `SESSION_SECRET`,
  `DATABASE_URL` at depth 1. Pino wildcards match one level each: add a path
  when a secret can sit deeper.
- `JwtAuthGuard` calls `PinoLogger.assign({ userId })`, so every log line after
  auth carries `userId`.
- Body-parser errors with `expose: true` and a 4xx status keep that status
  (413 `PAYLOAD_TOO_LARGE`, 415 `UNSUPPORTED_MEDIA_TYPE`, …).
- Compression is deliberately off (JSON API behind a reverse proxy that does
  gzip); revisit only with a measured reason.
