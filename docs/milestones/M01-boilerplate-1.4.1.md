# M01 — Update to boilerplate 1.4.1

| Field      | Value                                             |
| ---------- | ------------------------------------------------- |
| Status     | Done                                              |
| Depends on | —                                                 |
| ADR        | [ADR-0002](../adr/0002-adopt-bun-static-tools.md) |

## Goal

The project takes what `multirepo-final` released between 1.2.2 and 1.4.1: the dependency security patches, format, lint and typecheck on Bun with the same rules, and its own JWT claims.

## Scope

- Security (1.4.1): the `minimatch` and `ws` overrides.
- Tooling (1.4.0): `bun fmt`, `bun lint` and `bun check` in the scripts, the pre-commit hook and `modules:apply`; removal of the packages they replace.
- JWT issuer and audience: `my-console-api` and `my-console-web`.
- `package.json#boilerplate.version` set to `1.4.1`, docs and CHANGELOG.

## Out of scope

- The mongoose patch (`d170713`): this project has no mongoose.
- The rest of 1.3.0 (pruning for fresh scaffolds) and the base's M17 evaluation docs.
- Lint, format or type rules, Dockerfiles, CI workflows and `platform-config`.

## Tasks

- [x] Cherry-pick the `minimatch` and `ws` patch (`41738bb`) and pass the audit gate.
- [x] Add `bun` as a pinned root devDependency and allow its install script.
- [x] Switch the `format`, `format:check`, `lint` and `typecheck` scripts.
- [x] Switch lint-staged, `docs:check` and the formatting step of `modules:apply`, with a test.
- [x] Remove the unused `prettier`, `eslint` and `typescript` entries.
- [x] Rename the JWT issuer and audience.
- [x] Set `boilerplate.version` to `1.4.1`.
- [x] Update the docs and the CHANGELOG.

## Acceptance criteria

- **AC-M01.1** After `pnpm install`, the scripts run Bun 1.5.0 from `node_modules`.
- **AC-M01.2** `pnpm format:check`, `lint` and `typecheck` pass, and a driver import in a feature file fails `pnpm lint`.
- **AC-M01.3** `prettier` is gone, and `eslint` and `typescript` remain only where ADR-0002 lists them.
- **AC-M01.4** Tests, coverage thresholds, api e2e and builds pass with no rule changed. The only test edits are the Bun formatting test and the JWT claim values.
- **AC-M01.5** `pnpm audit` gate, `modules:check`, `docs:check`, `perf:check` and `test:scripts` pass.
- **AC-M01.6** The Docker smoke test and the web e2e suite pass with the new claims.

## Verification

```bash
pnpm install
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test:coverage
pnpm test:e2e
pnpm build
pnpm test:scripts
pnpm modules:check
pnpm docs:check
pnpm perf:check
node scripts/audit-gate.mjs
pnpm docker:smoke
pnpm test:e2e:web
```

## Results (2026-12-31)

- All acceptance criteria were checked locally on Windows. No CI run on this branch yet, so Bun on Linux is unverified here.
- `pnpm test:coverage`, `test:e2e` (41), `test:scripts` (100), `test:e2e:web` (14) and `docker:smoke` pass, and a seeded `drizzle-orm` import fails `pnpm lint`.
- `pnpm perf:images` reports the api image at 249.4 MB against a 241 MB budget. The script marks it advisory on a containerd image store, and the runtime images contain no Bun; CI is the gate.
