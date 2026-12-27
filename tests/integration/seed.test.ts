import { count, inArray, sql } from 'drizzle-orm';
import { afterAll, expect, inject, it } from 'vitest';
import * as s from '@/shared/db/schema';
import { clearDemo } from '../../scripts/clear-demo';
import { demoUsers, seed } from '../../scripts/seed';
import { codeOf, makeListing, makeOrder, makeUser, open } from './helpers';
const { db, close } = open();
afterAll(close);
it('seeds once, with orders in every status', async () => {
  expect(await seed(db)).toBe(true); expect(await seed(db)).toBe(false);
  const seeded = await db.select({ status: s.orders.status, n: count() }).from(s.orders).where(sql`${s.orders.number} like 'SD-%'`).groupBy(s.orders.status);
  expect(seeded).toHaveLength(s.orderStatus.enumValues.length); expect(seeded.every(r => r.n === 2)).toBe(true);
});
it('has no bridal items in Elbasan and some in the north', async () => {
  const bridal = sql`${s.listings.categoryId} = (select id from categories where slug = 'bridal')`, n = async (city: string, more = sql`true`) => (await db.select({ n: count() }).from(s.listings).where(sql`${s.listings.city} = ${city} and ${s.listings.status} <> 'draft' and ${more}`))[0]!.n;
  expect(await n('Elbasan')).toBeGreaterThan(0); expect(await n('Elbasan', bridal)).toBe(0); expect(await n('Rrëshen')).toBeGreaterThan(0); expect(await n('Rubik')).toBeGreaterThan(0);
});
it('takes the demo out again and leaves members alone', async () => {
  const member = await makeUser(db), mine = await makeListing(db, member), all = async () => (await db.select({ n: count() }).from(s.users).where(inArray(s.users.id, demoUsers)))[0]!.n;
  expect(await all()).toBe(30); expect(await clearDemo(inject('databaseUrl'))).toBe(300);
  expect(await all()).toBe(0); expect((await db.select({ n: count() }).from(s.orders).where(sql`${s.orders.number} like 'SD-%'`))[0]!.n).toBe(0);
  expect((await db.select().from(s.listings).where(sql`${s.listings.id} = ${mine}`))).toHaveLength(1);
  const other = await makeOrder(db, member, await makeUser(db), mine); await db.insert(s.orderEvents).values({ orderId: other, toStatus: 'DRAFT', actorType: 'test' });
  expect(await codeOf(db.delete(s.orderEvents).where(sql`${s.orderEvents.orderId} = ${other}`))).toBe('23001'); // history is append-only again
  expect(await clearDemo(inject('databaseUrl'))).toBe(0);
});
