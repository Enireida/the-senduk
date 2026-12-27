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
it('has no bridal items in Elbasan, also in a database filled earlier', async () => {
  const where = sql`${s.listings.city} = 'Elbasan' and ${s.listings.categoryId} = (select id from categories where slug = 'bridal')`;
  await db.update(s.listings).set({ city: 'Elbasan' }).where(sql`${s.listings.id} in (select l.id from listings l join listing_photos p on p.listing_id = l.id where p.path like '/seed/bridal-%')`);
  expect((await db.select({ n: count() }).from(s.listings).where(where))[0]!.n).toBeGreaterThan(0);
  await seed(db);
  expect((await db.select({ n: count() }).from(s.listings).where(where))[0]!.n).toBe(0);
  const north = await db.select({ city: s.listings.city }).from(s.listings).where(sql`${s.listings.city} in ('Rrëshen', 'Rubik') and ${s.listings.status} = 'active'`).groupBy(s.listings.city);
  expect(north).toHaveLength(2);
});
