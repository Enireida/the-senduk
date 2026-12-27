import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { connect } from '../src/shared/db/client';

/** Apart from `pg.ts`, so that work on a real host never loads the local database program. */
export async function migrateDatabase(url: string) {
  const { db, close } = connect(url, 1);
  try { await migrate(db, { migrationsFolder: resolve('drizzle') }); } finally { await close(); }
}
