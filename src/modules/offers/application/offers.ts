import { and, asc, eq, gt, inArray, lte, or, sql } from 'drizzle-orm';
import { minPrice } from '@/modules/catalog/application/manage-listing';
import { areBlocked, ensureConversation } from '@/modules/messaging/application/conversations';
import { notify, type NotificationType } from '@/modules/notifications/application/notifications';
import type { Database, Tx } from '@/shared/db/client';
import { listings, messages, offerItems, offers, profiles } from '@/shared/db/schema';
import { answerOffer, checkAmount, checkBundle, expiry, MAX_BUNDLE, type OfferAction, type OfferProblem } from '../domain/offer';

// Members have no database right to write offers, so this file runs as system code and checks the person itself.
// Lock order is always items first (by ID), then the offer. That way two answers can never wait for each other.
export type DealProblem = OfferProblem | 'not_found' | 'blocked' | 'unavailable' | 'already_open' | 'already_accepted' | 'price_changed';
export type DealResult = { conversationId: string } | { problem: DealProblem };

const lockItems = (tx: Tx, ids: string[]) => tx.select().from(listings).where(inArray(listings.id, ids)).orderBy(asc(listings.id)).for('update');
const nameOf = async (tx: Tx, id: string) => (await tx.select({ username: profiles.username }).from(profiles).where(eq(profiles.userId, id)))[0]!.username;
type OfferRow = typeof offers.$inferSelect;

/** Adds the offer, shows it in the conversation and tells the other side. */
async function place(tx: Tx, o: { listingId: string; buyerId: string; sellerId: string; byBuyer: boolean; amount: number; items: string[]; title: string; type: NotificationType }, now: Date): Promise<DealResult> {
  const conversationId = await ensureConversation(tx, o), maker = o.byBuyer ? o.buyerId : o.sellerId;
  const [made] = await tx.insert(offers).values({ listingId: o.listingId, buyerId: o.buyerId, byBuyer: o.byBuyer, amount: o.amount, expiresAt: expiry(now) }).returning({ id: offers.id });
  if (o.items.length > 1) await tx.insert(offerItems).values(o.items.map(listingId => ({ offerId: made!.id, listingId })));
  await tx.insert(messages).values({ conversationId, senderId: maker, kind: 'offer', offerId: made!.id });
  await notify(tx, o.byBuyer ? o.sellerId : o.buyerId, o.type, { conversationId, title: o.title, amount: String(o.amount), username: await nameOf(tx, maker) });
  return { conversationId };
}

/** One item, or several of the same seller. */
export const makeOffer = (db: Database, buyerId: string, listingIds: string[], amount: number, now = new Date()): Promise<DealResult> => db.transaction(async tx => {
  const ids = [...new Set(listingIds)].sort(), rows = ids.length && ids.length <= MAX_BUNDLE ? await lockItems(tx, ids) : [], [lead] = rows;
  if (!lead || rows.length !== ids.length || rows.some(r => r.sellerId === buyerId || r.sellerId !== lead.sellerId || ['draft', 'hidden', 'removed'].includes(r.status))) return { problem: 'not_found' };
  if (await areBlocked(tx, buyerId, lead.sellerId)) return { problem: 'blocked' };
  if (rows.some(r => r.status !== 'active')) return { problem: 'unavailable' };
  const bundle = rows.length > 1 ? checkBundle(rows.map(r => ({ id: r.id, sellerId: r.sellerId, price: r.price!, available: true })), buyerId) : { total: lead.price! };
  if ('problem' in bundle) return { problem: 'not_found' };
  await expireOffers(tx, { listingId: lead.id }, now);
  const before = await tx.select({ status: offers.status }).from(offers).where(and(eq(offers.listingId, lead.id), eq(offers.buyerId, buyerId), or(eq(offers.status, 'open'), and(eq(offers.status, 'accepted'), gt(offers.expiresAt, now)))));
  if (before.length) return { problem: before.some(o => o.status === 'accepted') ? 'already_accepted' : 'already_open' };
  const problem = checkAmount(amount, { asking: bundle.total, minimum: (await minPrice(tx)) * rows.length });
  if (problem) return { problem };
  return place(tx, { listingId: lead.id, buyerId, sellerId: lead.sellerId, byBuyer: true, amount, items: ids, title: lead.title, type: 'offer_received' }, now);
});

export const respondToOffer = (db: Database, userId: string, offerId: string, action: OfferAction, amount: number | null, now = new Date()): Promise<DealResult> => db.transaction(async tx => {
  const [seen] = await tx.select().from(offers).where(eq(offers.id, offerId));
  if (!seen) return { problem: 'not_found' };
  const parts = (await tx.select({ id: offerItems.listingId }).from(offerItems).where(eq(offerItems.offerId, offerId))).map(p => p.id);
  const rows = await lockItems(tx, parts.length ? parts : [seen.listingId]), lead = rows.find(r => r.id === seen.listingId)!;
  const [o] = await tx.select().from(offers).where(eq(offers.id, offerId)).for('update');
  if (!o || (userId !== o.buyerId && userId !== lead.sellerId)) return { problem: 'not_found' };
  const answer = answerOffer({ status: o.status, by: o.byBuyer ? 'buyer' : 'seller', amount: o.amount, expiresAt: o.expiresAt }, userId === o.buyerId ? 'buyer' : 'seller', action, now);
  if ('problem' in answer) return answer;
  if (await areBlocked(tx, o.buyerId, lead.sellerId)) return { problem: 'blocked' };
  const asking = rows.reduce((sum, r) => sum + (r.price ?? 0), 0);
  if (action === 'accept' || action === 'counter') {
    if (rows.some(r => r.status !== 'active')) return { problem: 'unavailable' };
    if (action === 'accept' && o.amount > asking) return { problem: 'price_changed' }; // the seller lowered the price meanwhile: nobody should pay more than it
  }
  if (action === 'counter') { const problem = checkAmount(amount ?? 0, { asking, minimum: (await minPrice(tx)) * rows.length, previous: o.amount }); if (problem) return { problem }; }
  // An accepted price holds for the same time again, so there is time to order.
  await tx.update(offers).set({ status: answer.status, ...(action === 'accept' && { expiresAt: expiry(now) }) }).where(eq(offers.id, offerId));
  const other = userId === o.buyerId ? lead.sellerId : o.buyerId;
  if (action === 'counter') return place(tx, { listingId: lead.id, buyerId: o.buyerId, sellerId: lead.sellerId, byBuyer: userId === o.buyerId, amount: amount!, items: rows.map(r => r.id), title: lead.title, type: 'offer_countered' }, now);
  const conversationId = await ensureConversation(tx, { listingId: lead.id, buyerId: o.buyerId, sellerId: lead.sellerId });
  if (action !== 'withdraw') await notify(tx, other, action === 'accept' ? 'offer_accepted' : 'offer_declined', { conversationId, title: lead.title, amount: String(o.amount), username: await nameOf(tx, userId) });
  return { conversationId };
});

/** Writes down offers whose time is over and tells whoever made them. Rules never depend on this having run: `currentStatus` looks at the clock. */
export async function expireOffers(db: Database | Tx, scope: { userId: string } | { listingId: string }, now = new Date()): Promise<number> {
  return db.transaction(async tx => {
    const whose = 'listingId' in scope ? eq(offers.listingId, scope.listingId) : or(eq(offers.buyerId, scope.userId), inArray(offers.listingId, tx.select({ id: listings.id }).from(listings).where(eq(listings.sellerId, scope.userId))));
    const over: OfferRow[] = await tx.update(offers).set({ status: 'expired' }).where(and(eq(offers.status, 'open'), lte(offers.expiresAt, now), whose)).returning();
    for (const o of over) {
      const [l] = await tx.select({ title: listings.title, sellerId: listings.sellerId }).from(listings).where(eq(listings.id, o.listingId));
      await notify(tx, o.byBuyer ? o.buyerId : l!.sellerId, 'offer_expired', { conversationId: await ensureConversation(tx, { listingId: o.listingId, buyerId: o.buyerId, sellerId: l!.sellerId }), title: l!.title, amount: String(o.amount) });
    }
    return over.length;
  });
}
export const hasExpired = async (db: Database, userId: string) => (await db.execute<{ due: boolean }>(sql`select exists (select 1 from offers o join listings l on l.id = o.listing_id where o.status = 'open' and o.expires_at <= now() and ${userId} in (o.buyer_id::text, l.seller_id::text)) as due`))[0]!.due;
