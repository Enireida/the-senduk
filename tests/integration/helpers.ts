import { randomUUID } from 'node:crypto';
import { inject } from 'vitest';
import { connect, type Database } from '@/shared/db/client';
import { categories, listings, orderItems, orders, profiles, users } from '@/shared/db/schema';

export const open = () => connect(inject('databaseUrl'));
export async function makeUser(db: Database) {
  const id = randomUUID();
  await db.insert(users).values({ id, email: `${id}@example.test` });
  await db.insert(profiles).values({ userId: id, username: 'u' + id.slice(0, 8), city: 'Tiranë' });
  return id;
}
export async function makeListing(db: Database, sellerId: string, status: 'draft' | 'active' = 'active') {
  const [c] = await db.insert(categories).values({ slug: randomUUID(), nameSq: 'Provë', nameEn: 'Test' }).returning();
  const [l] = await db.insert(listings).values({ sellerId, status, title: 'Fustan', categoryId: c!.id, condition: 'very_good', price: 2000, parcelSize: 'small', city: 'Tiranë', publishedAt: new Date() }).returning();
  return l!.id;
}
export async function makeOrder(db: Database, buyerId: string, sellerId: string, listingId: string) {
  return db.transaction(async tx => {
    const [o] = await tx.insert(orders).values({ number: randomUUID(), buyerId, sellerId, paymentMethod: 'cod', itemsTotal: 2000, shippingTotal: 300, buyerFee: 150, total: 2450, feeRules: { fixed: 50, bps: 500 }, shippingAddress: {} }).returning();
    await tx.insert(orderItems).values({ orderId: o!.id, listingId, title: 'Fustan', price: 2000 });
    return o!.id;
  });
}
/** Drizzle wraps database errors; tests care about the database's own code. */
export const codeOf = (p: Promise<unknown>) => p.then(() => 'ok', (e: { code?: string; cause?: { code?: string } }) => e.cause?.code ?? e.code ?? 'unknown');
