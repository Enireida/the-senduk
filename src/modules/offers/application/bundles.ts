import { and, count, eq, inArray, notInArray } from 'drizzle-orm';
import { cards } from '@/modules/catalog/application/read-listings';
import { areBlocked } from '@/modules/messaging/application/conversations';
import { asUser, type Database } from '@/shared/db/client';
import { bundleItems, bundles, listings, profiles, settings } from '@/shared/db/schema';
import type { FeeRules } from '@/shared/money';
import { MAX_BUNDLE } from '../domain/offer';

/** Adds or takes out one item. The bundle itself is made on first use, one per seller. */
export const setBundled = (db: Database, userId: string, listingId: string, on: boolean): Promise<'done' | 'not_found' | 'full'> => asUser(db, userId, async tx => {
  const [l] = await tx.select().from(listings).where(eq(listings.id, listingId));
  if (!l || l.sellerId === userId) return 'not_found';
  const mine = and(eq(bundles.buyerId, userId), eq(bundles.sellerId, l.sellerId));
  if (!on) { await tx.delete(bundleItems).where(and(eq(bundleItems.listingId, listingId), inArray(bundleItems.bundleId, tx.select({ id: bundles.id }).from(bundles).where(mine)))); return 'done'; }
  if (l.status !== 'active' || (await areBlocked(tx, userId, l.sellerId))) return 'not_found';
  await tx.insert(bundles).values({ buyerId: userId, sellerId: l.sellerId }).onConflictDoNothing();
  const [b] = await tx.select().from(bundles).where(mine);
  const [n] = await tx.select({ n: count() }).from(bundleItems).innerJoin(listings, eq(listings.id, bundleItems.listingId)).where(and(eq(bundleItems.bundleId, b!.id), eq(listings.status, 'active')));
  if (n!.n >= MAX_BUNDLE) return 'full';
  await tx.insert(bundleItems).values({ bundleId: b!.id, listingId }).onConflictDoNothing();
  return 'done';
});
/** Items that are no longer on sale simply stop counting. */
export const getBundle = (db: Database, userId: string, username: string) => asUser(db, userId, async tx => {
  const [seller] = await tx.select({ id: profiles.userId, username: profiles.username }).from(profiles).where(eq(profiles.username, username.toLowerCase()));
  if (!seller || seller.id === userId) return null;
  const chosen = (await tx.select({ id: bundleItems.listingId }).from(bundleItems).innerJoin(bundles, eq(bundles.id, bundleItems.bundleId)).where(eq(bundles.sellerId, seller.id))).map(r => r.id);
  const onSale = and(eq(listings.sellerId, seller.id), eq(listings.status, 'active'));
  return { seller, closed: await areBlocked(tx, userId, seller.id), items: chosen.length ? await cards(tx, and(onSale, inArray(listings.id, chosen)), MAX_BUNDLE) : [], others: await cards(tx, chosen.length ? and(onSale, notInArray(listings.id, chosen)) : onSale, 60) };
});
export const isBundled = (db: Database, userId: string, listingId: string) => asUser(db, userId, async tx => (await tx.select({ id: bundleItems.listingId }).from(bundleItems).where(eq(bundleItems.listingId, listingId))).length > 0);
export async function feeRules(db: Database): Promise<FeeRules> {
  const [s] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, 'buyer_fee')), v = s?.value as FeeRules | undefined;
  if (!Number.isSafeInteger(v?.fixed) || !Number.isSafeInteger(v?.bps)) throw new Error('Setting buyer_fee is missing');
  return v!;
}
