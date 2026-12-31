# ADR-0002 — Adopt `bun fmt`, `bun lint` and `bun check`

- Status: Accepted
- Date: 2026-12-31
- Supersedes: — / Superseded-by: —

## Context

The `multirepo-final` boilerplate moved format, lint and typecheck to Bun in release 1.4.0 (commit `838f6f6`). Its measurements found the same results as Prettier, ESLint and `tsc --noEmit` in about a tenth of the time. This project takes that change as part of its update from 1.2.2 to 1.4.1 ([M01](../milestones/M01-boilerplate-1.4.1.md)).

## Decision

- `bun` 1.5.0 is a root devDependency, pinned exactly. `pnpm install` brings it, and its install script is allowed in `pnpm-workspace.yaml` because it puts the binary in place.
- `format` and `format:check` run `bun fmt`, `lint` runs `bun lint --type-aware`, and `typecheck` runs `bun check`. The pre-commit hook and `modules:apply` use the same tools.
- Every call passes `--no-script`. Without it, `bun lint` runs the package's own `lint` script.
- The rules do not change: Bun reads the existing `eslint.config.*`, `prettier.config.mjs` and `.prettierignore`.
- Packages left unused are removed: `prettier` everywhere; `eslint` except in `config-eslint` and `ui`, whose plugins need it as a peer; `typescript` except in api and contracts (build), web (Next.js) and `config-eslint` (typescript-eslint).
- pnpm, Turborepo, Vitest and the Node runtime stay.

From the boilerplate's 1.3.0 release (clean start for new projects) only the JWT claim rename is taken: the issuer and audience become `my-console-api` and `my-console-web`. The rest prunes a fresh scaffold, which this project already did ([ADR-0001](./0001-scaffold-my-console.md)).

## Alternatives

- **Stay on Prettier, ESLint and `tsc`.** Works, but every later tooling change from the boilerplate would conflict.
- **Install Bun globally.** Versions can drift between machines, and CI would need a setup step.

## Consequences

- Lint, types and format run much faster locally.
- `bun check` follows TypeScript 7.1, while the api and contracts builds and `next build` use 6.0.3. The build still catches an error that only 6.0.3 reports.
- The ESLint editor extension no longer finds `eslint` from api, web or contracts. Setting `eslint.nodePath` to `packages/config-eslint/node_modules` in personal editor settings should restore it (not tested).
- A Bun upgrade can change lint, format and type results at once. Treat it as a toolchain upgrade.
- Access tokens issued before the rename are rejected. They live 15 minutes, and a refresh issues a new one.
- To go back, restore the scripts and the removed packages; no config file has to change.
