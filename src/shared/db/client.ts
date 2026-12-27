import { sql } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type Database = PostgresJsDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

const nearby = (url: string) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
/** Anything but this computer is reached encrypted. With DATABASE_CA_CERT (the host's certificate text) the server must prove who it is. */
const encryption = (url: string) => { const ca = process.env.DATABASE_CA_CERT; return nearby(url) ? false : ca ? { ca: ca.replaceAll('\\n', '\n'), rejectUnauthorized: true } : 'require' as const; };
export function connect(url: string, max = 10) {
  // Supabase's transaction pooler does not support prepared statements.
  const client = postgres(url, { max, prepare: false, ssl: encryption(url), onnotice: () => {} });
  return { db: drizzle(client, { schema }), close: () => client.end() };
}

/** Runs queries as a member (or as a visitor when `userId` is null). Row-level security applies. */
export function asUser<T>(db: Database, userId: string | null, run: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async tx => {
    await tx.execute(sql`select set_config('app.user_id', ${userId ?? ''}, true), set_config('role', 'senduk_app', true)`);
    return run(tx);
  });
}
