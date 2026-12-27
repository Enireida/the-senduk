import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import EmbeddedPostgres from 'embedded-postgres';
import { connect } from '../src/shared/db/client';

export const freePort = () => new Promise<number>((ok, fail) => {
  const s = createServer().once('error', fail).listen(0, '127.0.0.1', () => { const a = s.address(); s.close(() => (a && typeof a === 'object' ? ok(a.port) : fail(new Error('no port')))); });
});
/** A real PostgreSQL 17 for local work and tests. Not used by any deployment. */
export async function startPostgres(dir: string, port: number, persistent: boolean) {
  const databaseDir = resolve(dir), fresh = !existsSync(resolve(databaseDir, 'PG_VERSION'));
  const pg = new EmbeddedPostgres({ databaseDir, port, user: 'postgres', password: 'local-only', persistent, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: () => {} });
  if (fresh) await pg.initialise();
  await pg.start();
  if (fresh) await pg.createDatabase('senduk');
  return { url: `postgres://postgres:local-only@127.0.0.1:${port}/senduk`, stop: () => pg.stop() };
}
export async function migrateDatabase(url: string) {
  const { db, close } = connect(url, 1);
  try { await migrate(db, { migrationsFolder: resolve('drizzle') }); } finally { await close(); }
}
