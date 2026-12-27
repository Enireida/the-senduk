import { count, sql } from 'drizzle-orm';
import { afterAll, expect, it } from 'vitest';
import * as s from '@/shared/db/schema';
import { seed } from '../../scripts/seed';
import { open } from './helpers';
const { db, close } = open();
afterAll(close);
it('seeds once, with orders in every status', async () => {
  expect(await seed(db)).toBe(true); expect(await seed(db)).toBe(false);
  const seeded = await db.select({ status: s.orders.status, n: count() }).from(s.orders).where(sql`${s.orders.number} like 'SD-%'`).groupBy(s.orders.status);
  expect(seeded).toHaveLength(s.orderStatus.enumValues.length); expect(seeded.every(r => r.n === 2)).toBe(true);
});
