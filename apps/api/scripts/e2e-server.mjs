import { readFileSync } from 'node:fs';
import { execFileSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/**
 * Database + built api for the web E2E suite (apps/web/playwright.config.ts).
 * The engine follows the wiring in src/app.module.ts: MongoDB runs in memory;
 * Postgres runs in Docker (private compose project `e2e`) and is migrated with
 * the real `db:migrate` step. `--down` removes the Postgres container (called
 * by apps/web/e2e/global-teardown.ts; Playwright kills this process tree).
 * Each engine's branch sits in its marker region so `modules:apply` can drop it.
 */
let engine = 'mongo';
// The engine follows the wiring in src/app.module.ts: Postgres only when its
// module is live there.
const appModule = readFileSync(new URL('../src/app.module.ts', import.meta.url), 'utf8');
if (/^\s*PostgresDatabaseModule\.forRoot\(\)/m.test(appModule)) engine = 'postgres';
const down = process.argv.includes('--down');

const API_DIR = fileURLToPath(new URL('..', import.meta.url));

function compose(...args) {
  const file = fileURLToPath(new URL('../../../compose.dev.yaml', import.meta.url));
  execFileSync('docker', ['compose', '-p', 'e2e', '-f', file, ...args], {
    stdio: 'inherit',
    env: { ...process.env, POSTGRES_PORT: process.env.E2E_POSTGRES_PORT },
  });
}

if (engine === 'postgres') {
  compose('down', '-v');
  if (!down) {
    compose('up', '-d', '--wait', 'postgres');
    execSync('pnpm db:migrate', { cwd: API_DIR, stdio: 'inherit', env: process.env });
  }
}

if (down) {
  process.exit(0);
}

await import('../dist/main.js');
