import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser } from '@/shared/db/client';
import { addresses, auditLog, ledgerAccounts, ledgerEntries, ledgerTransactions, listings, orders, profiles, users } from '@/shared/db/schema';
import { codeOf, makeListing, makeOrder, makeUser, open } from './helpers';

const { db, close } = open();
let a: string, b: string, c: string, orderId: string, draftId: string;
beforeAll(async () => {
  [a, b, c] = [await makeUser(db), await makeUser(db), await makeUser(db)];
  draftId = await makeListing(db, a, 'draft');
  orderId = await makeOrder(db, b, a, await makeListing(db, a));
  await db.insert(addresses).values({ userId: a, fullName: 'Provë', phone: '+355690000000', municipality: 'Tiranë', locality: 'Tiranë', landmark: 'Pranë parkut' });
});
afterAll(close);

describe('row-level security', () => {
  it('shows a member only their own account', async () => {
    expect((await asUser(db, a, tx => tx.select().from(users))).map(u => u.id)).toEqual([a]);
    expect(await asUser(db, null, tx => tx.select().from(users))).toEqual([]);
  });
  it('hides addresses from everyone else', async () => {
    expect(await asUser(db, a, tx => tx.select().from(addresses))).toHaveLength(1);
    expect(await asUser(db, b, tx => tx.select().from(addresses))).toHaveLength(0);
    expect(await codeOf(asUser(db, b, tx => tx.insert(addresses).values({ userId: a, fullName: 'x', phone: 'x', municipality: 'x', locality: 'x', landmark: 'x' })))).toBe('42501');
  });
  it('lets a member edit only their own profile, and only safe columns', async () => {
    await asUser(db, b, tx => tx.update(profiles).set({ bio: 'hyrje e huaj' }).where(eq(profiles.userId, a)));
    expect((await db.select().from(profiles).where(eq(profiles.userId, a)))[0]!.bio).toBe('');
    expect(await codeOf(asUser(db, a, tx => tx.update(profiles).set({ sellerType: 'business' }).where(eq(profiles.userId, a))))).toBe('42501');
    expect(await codeOf(asUser(db, a, tx => tx.update(users).set({ role: 'admin' }).where(eq(users.id, a))))).toBe('42501');
  });
  it('shows drafts only to the seller', async () => {
    const read = (u: string | null) => asUser(db, u, tx => tx.select().from(listings).where(eq(listings.id, draftId)));
    expect(await read(a)).toHaveLength(1); expect(await read(b)).toHaveLength(0); expect(await read(null)).toHaveLength(0);
  });
  it('shows an order only to its two parties', async () => {
    const read = (u: string) => asUser(db, u, tx => tx.select({ id: orders.id }).from(orders).where(eq(orders.id, orderId)));
    expect(await read(a)).toHaveLength(1); expect(await read(b)).toHaveLength(1); expect(await read(c)).toHaveLength(0);
    for (const u of [a, b, c]) expect(await codeOf(asUser(db, u, tx => tx.select({ address: orders.shippingAddress }).from(orders)))).toBe('42501'); // never through this path, not even for the buyer
  });
  it('does not leak the restricted role or user into the next query', async () => {
    await asUser(db, a, tx => tx.select().from(users));
    expect((await db.select().from(users)).length).toBeGreaterThan(1);
  });
  it('protects every table', async () => {
    const open = await db.execute(sql`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect([...open]).toEqual([]);
  });
});

describe('rules that bind system code too', () => {
  const post = (amounts: number[]) => db.transaction(async tx => {
    const [acc] = await tx.insert(ledgerAccounts).values({ code: randomUUID() }).returning();
    const [t] = await tx.insert(ledgerTransactions).values({ kind: 'test', idempotencyKey: randomUUID() }).returning();
    await tx.insert(ledgerEntries).values(amounts.map(amount => ({ transactionId: t!.id, accountId: acc!.id, amount, currency: 'ALL' })));
    return t!.id;
  });
  it('accepts only balanced ledger transactions', async () => {
    expect(await codeOf(post([100, -60, -40]))).toBe('ok');
    expect(await codeOf(post([100, -99]))).toBe('23514');
  });
  it('keeps the ledger and audit log append-only', async () => {
    const id = await post([5, -5]);
    expect(await codeOf(db.update(ledgerEntries).set({ amount: 9 }).where(eq(ledgerEntries.transactionId, id)))).toBe('23001');
    expect(await codeOf(db.delete(ledgerEntries).where(eq(ledgerEntries.transactionId, id)))).toBe('23001');
    await db.insert(auditLog).values({ action: 'x', targetType: 'x', targetId: 'x' });
    expect(await codeOf(db.delete(auditLog))).toBe('23001');
  });
  it('refuses a direct order status change', async () => {
    expect(await codeOf(db.update(orders).set({ status: 'COMPLETED' }).where(eq(orders.id, orderId)))).toBe('23001');
  });
  it('lets 20 simultaneous buyers create exactly one order for an item', async () => {
    const listing = await makeListing(db, a), buyers = await Promise.all(Array.from({ length: 20 }, () => makeUser(db)));
    const results = await Promise.all(buyers.map(x => codeOf(makeOrder(db, x, a, listing))));
    expect(results.filter(r => r === 'ok')).toHaveLength(1);
    expect(results.filter(r => r === '23505')).toHaveLength(19);
  });
});
