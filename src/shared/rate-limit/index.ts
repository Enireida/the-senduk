import { sql } from 'drizzle-orm';
import type { Database } from '@/shared/db/client';
import { rateLimits } from '@/shared/db/schema';

/** Fixed window, counted in Postgres so it holds across server instances. Returns false when over the limit. */
export async function allow(db: Database, key: string, limit: number, windowSeconds: number, now = Date.now()): Promise<boolean> {
  const windowStart = new Date(Math.floor(now / 1000 / windowSeconds) * windowSeconds * 1000);
  const [row] = await db.insert(rateLimits).values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + 1` } }).returning({ count: rateLimits.count });
  return row!.count <= limit;
}
