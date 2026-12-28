/** `pnpm dev`: starts Postgres, migrates, then runs Next.js. `--test` uses a fresh database with seed data and the production build; `--empty` leaves the seed out.
 *  `pnpm view` (`--fast`): the same local data as `pnpm dev`, built first, so pages open at once. Code changes need a restart. */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { freePort, migrateDatabase, startPostgres } from './pg';
import { seedUrl } from './seed';

const test = process.argv.includes('--test'), fast = process.argv.includes('--fast'), port = process.env.PORT ?? (test ? '3100' : '3000');
if (!test && !existsSync('.env.local')) writeFileSync('.env.local', `OTP_SECRET=${randomBytes(32).toString('hex')}\n`);
if (existsSync('.env.local')) process.loadEnvFile('.env.local');
if (fast && spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { stdio: 'inherit' }).status !== 0) process.exit(1);
const photos = test ? '.local/e2e-photos' : '.local/photos';
if (test) for (const dir of ['.local/e2e', photos]) rmSync(dir, { recursive: true, force: true });
const worker = process.env.WORKER_SECRET ?? randomBytes(32).toString('hex');
const pg = await startPostgres(test ? '.local/e2e' : '.local/pg', test ? await freePort() : 54329, !test);
mkdirSync('.local', { recursive: true });
writeFileSync(test ? '.local/e2e.url' : '.local/dev.url', pg.url); // for scripts/staff.ts and the browser tests
await migrateDatabase(pg.url);
// Never in `pnpm dev`: real items live there.
if (test && !process.argv.includes('--empty') && await seedUrl(pg.url)) console.log('Seeded 30 users, 300 listings and 32 orders.');
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', test || fast ? 'start' : 'dev', '--port', port], {
  stdio: 'inherit', env: { ...process.env, APP_ENV: test ? 'test' : 'local', APP_URL: `http://localhost:${port}`, DATABASE_URL: pg.url, AUTH_PROVIDER: process.env.AUTH_PROVIDER ?? 'mock', SMS_PROVIDER: process.env.SMS_PROVIDER ?? 'mock', STORAGE_PROVIDER: process.env.STORAGE_PROVIDER ?? 'mock', COURIER_PROVIDER: process.env.COURIER_PROVIDER ?? 'mock', WORKER_SECRET: worker, MOCK_PHOTO_DIR: photos, OTP_SECRET: process.env.OTP_SECRET ?? randomBytes(32).toString('hex') }
});
// Stands in for the scheduler: moves orders whose time is over once a minute.
if (!test) setInterval(() => void fetch(`http://localhost:${port}/api/worker`, { method: 'POST', headers: { authorization: `Bearer ${worker}` } }).catch(() => {}), 60_000);
let ending = false;
const end = async (code: number) => { if (ending) return; ending = true; app.kill(); await pg.stop(); process.exit(code); };
process.on('SIGINT', () => void end(0)); process.on('SIGTERM', () => void end(0)); app.on('exit', code => void end(code ?? 0));
