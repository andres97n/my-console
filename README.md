# my-console

NestJS 11 api and Next.js 16 web app (BFF) sharing Zod contracts, on PostgreSQL, with auth. Built from the `multirepo-final` boilerplate.

Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Agents start at [AGENTS.md](AGENTS.md).

## Prerequisites

- Node 24 (`.nvmrc`) and pnpm 11 (`packageManager`; other package managers are refused).
- Docker, for the dev database, the prod-like stack and the Postgres tests.

## Quick start

```bash
pnpm install
cp apps/api/.env.example apps/api/.env          # dev defaults work as is
cp apps/web/.env.example apps/web/.env.local
pnpm dev:db                                     # PostgreSQL on 127.0.0.1:5432
pnpm --filter api db:migrate                    # apply migrations
pnpm --filter @repo/contracts build             # dev servers read the built contracts
pnpm dev                                        # api :3001, web :3000
```

- `pnpm build` needs `API_URL` in `apps/web/.env.local`, plus `APP_ORIGIN` and `SESSION_SECRET` (at least 32 bytes) with the auth module. `next build` runs in production mode, which rejects a secret containing `example`, so replace the example value in the copied file. See [apps/web](apps/web/AGENTS.md#environment).

- Health: http://localhost:3001/api/v1/health/ready and http://localhost:3000/api/health. OpenAPI: http://localhost:3001/api/docs.
- First admin (auth module): `pnpm --filter api seed:admin`, then log in at http://localhost:3000/login.
- Without `JWT_ACCESS_SECRET` the api signs with a per-process dev key (sessions end on restart). Production requires a real one.

## Choosing modules

The selection is fixed: `db-postgres` + `auth` ([ADR-0021](docs/adr/0021-scaffold-my-console.md)). See `modules.json`.

## Scripts

| Script                                         | What                                                  |
| ---------------------------------------------- | ----------------------------------------------------- |
| `pnpm dev` / `pnpm dev:db`                     | apps in watch mode / selected DB via compose.dev.yaml |
| `pnpm build`                                   | build every workspace                                 |
| `pnpm lint` / `pnpm typecheck`                 | ESLint (0 warnings) / strict `tsc`                    |
| `pnpm test` / `pnpm test:coverage`             | Vitest / with coverage thresholds (CI)                |
| `pnpm test:e2e`                                | api e2e (supertest)                                   |
| `pnpm test:e2e:web` / `pnpm test:e2e:web:ui`   | Playwright on the production build / in UI mode       |
| `pnpm test:scripts`                            | `node:test` for `scripts/`                            |
| `pnpm format` / `pnpm format:check`            | Prettier write / check                                |
| `pnpm docs:check`                              | links, anchors, `pnpm` scripts, env tables, ADR index |
| `pnpm modules:check`                           | module manifest and marker regions                    |
| `pnpm modules:list`                            | modules and the current selection                     |
| `pnpm docker:smoke`                            | build and run the stack, check it, tear down          |
| `pnpm perf:*`                                  | performance budgets (see below)                       |
| `pnpm --filter api db:generate` / `db:migrate` | Postgres migrations (explicit step)                   |
| `pnpm --filter api seed:admin`                 | create the first admin (auth)                         |

## Run with Docker

Production-like stack (api, web and PostgreSQL) from `compose.yaml`. See ADR-0012.

```bash
cp docker/api.env.example docker/api.env   # fill JWT_ACCESS_SECRET (openssl rand -base64 48)
cp docker/web.env.example docker/web.env   # fill SESSION_SECRET (openssl rand -base64 48)
cp docker/postgres.env.example docker/postgres.env # superuser + app role passwords; DATABASE_URL uses the app one
docker compose up -d --build --wait        # api :3001, web :3000 on 127.0.0.1, all healthy
docker compose run --rm api dist/infra/database/postgres/migrate.js        # migrations (entrypoint is node)
docker compose down                        # add -v to drop the database volume
pnpm docker:smoke                          # build, start, check health/non-root/leaks/SIGTERM, tear down
```

The api connects as the least-privilege `app` user. Never reuse the example passwords.

`docker/api.env` and `docker/web.env` use the api and web variables ([api](apps/api/AGENTS.md#environment), [web](apps/web/AGENTS.md#environment)). The database container uses:

| Var                 | File                  | Purpose                                               |
| ------------------- | --------------------- | ----------------------------------------------------- |
| `POSTGRES_PASSWORD` | `docker/postgres.env` | superuser password (provisioning only)                |
| `APP_DB_PASSWORD`   | `docker/postgres.env` | password of the `app` role; must match `DATABASE_URL` |

`APP_ORIGIN` is baked into the web image at build time (`APP_ORIGIN=https://app.example.com docker compose build web`) and must match `docker/web.env`.

## Performance budgets

`perf-budgets.json` sets, per project, first-load client JS per route (gzip KB), Lighthouse CI minimum scores and Docker image sizes. Values come from the measured baseline in [docs/perf/baseline.md](docs/perf/baseline.md), and the policy is [ADR-0015](docs/adr/0015-performance-budget-policy.md). You can raise a budget in a PR that gives the reason. The schema forbids removing a section or setting a budget to 0 or `null`.

```bash
pnpm perf:check                                # schema + lighthouserc files in sync
pnpm turbo run build --filter=web... && pnpm perf:bundle   # first-load JS per route (blocks CI)
pnpm perf:lhci                                 # LHCI, 3 runs median, desktop + mobile on / (needs Chrome or CHROME_PATH)
pnpm docker:smoke && pnpm perf:images          # image sizes vs images.*.maxMb (blocks CI; advisory locally on the containerd store)
pnpm perf:config write                         # regenerate lighthouserc*.json after editing perf-budgets.json
pnpm perf:api                                  # optional: p50/p95/p99 against a running api (not in CI)
```

Lighthouse runs in `warn` mode: a low score annotates the PR but does not fail it. To make it blocking, set `"lighthouse": { "mode": "error" }` and run `pnpm perf:config write`, after the calibration in ADR-0015.

## More

- [AGENTS.md](AGENTS.md): instructions for AI agents (and a fast map for humans).
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/DEVELOPMENT-RULES.md](docs/DEVELOPMENT-RULES.md) · [docs/FORKING.md](docs/FORKING.md)
- [docs/adr/](docs/adr/README.md): decision records.
- [SECURITY.md](SECURITY.md) · [CHANGELOG.md](CHANGELOG.md)
