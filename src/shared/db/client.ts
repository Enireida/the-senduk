import { sql } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type Database = PostgresJsDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

export function connect(url: string, max = 10) {
  // Supabase's transaction pooler does not support prepared statements.
  const client = postgres(url, { max, prepare: false, onnotice: () => {} });
  return { db: drizzle(client, { schema }), close: () => client.end() };
}

/** Runs queries as a member (or as a visitor when `userId` is null). Row-level security applies. */
export function asUser<T>(db: Database, userId: string | null, run: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async tx => {
    await tx.execute(sql`select set_config('app.user_id', ${userId ?? ''}, true), set_config('role', 'senduk_app', true)`);
    return run(tx);
  });
}
