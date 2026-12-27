import { and, asc, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { asUser, type Database } from '@/shared/db/client';
import { listingPhotos, listings, orderEvents, orderItems, orders, payouts, profiles, shipments } from '@/shared/db/schema';
import type { Address } from '../domain/address';

const photo = { path: listingPhotos.path, width: listingPhotos.width, height: listingPhotos.height };
/** Orders one person bought or sold. A seller sees one only after the buyer confirmed it. */
export const listOrders = (db: Database, userId: string, side: 'buying' | 'selling') => asUser(db, userId, async tx => {
  const rows = await tx.select({ id: orders.id, number: orders.number, status: orders.status, total: orders.total, itemsTotal: orders.itemsTotal, createdAt: orders.createdAt, username: profiles.username }).from(orders).innerJoin(profiles, eq(profiles.userId, side === 'buying' ? orders.sellerId : orders.buyerId))
    .where(side === 'buying' ? and(eq(orders.buyerId, userId), sql`${orders.status} <> 'DRAFT'`) : and(eq(orders.sellerId, userId), notInArray(orders.status, ['DRAFT', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT', 'EXPIRED']), sql`exists (select 1 from order_events e where e.order_id = ${orders.id} and e.to_status = 'CONFIRMED')`)).orderBy(desc(orders.createdAt)).limit(100);
  const items = rows.length ? await tx.select({ orderId: orderItems.orderId, title: orderItems.title, ...photo }).from(orderItems).leftJoin(listingPhotos, and(eq(listingPhotos.listingId, orderItems.listingId), eq(listingPhotos.position, 0))).where(inArray(orderItems.orderId, rows.map(r => r.id))).orderBy(asc(orderItems.listingId)) : [];
  return rows.map(r => ({ ...r, items: items.filter(i => i.orderId === r.id) }));
});
export async function getOrder(db: Database, userId: string, id: string) {
  const found = await asUser(db, userId, async tx => {
    const [o] = await tx.select({ id: orders.id, number: orders.number, buyerId: orders.buyerId, sellerId: orders.sellerId, status: orders.status, itemsTotal: orders.itemsTotal, shippingTotal: orders.shippingTotal, buyerFee: orders.buyerFee, sellerCommission: orders.sellerCommission, total: orders.total, deadlineAt: orders.deadlineAt }).from(orders).where(eq(orders.id, id));
    if (!o) return null;
    const people = await tx.select({ id: profiles.userId, username: profiles.username, city: profiles.city }).from(profiles).where(inArray(profiles.userId, [o.buyerId, o.sellerId]));
    const items = await tx.select({ id: orderItems.listingId, title: orderItems.title, price: orderItems.price, public: listings.id, ...photo }).from(orderItems).leftJoin(listings, eq(listings.id, orderItems.listingId)).leftJoin(listingPhotos, and(eq(listingPhotos.listingId, orderItems.listingId), eq(listingPhotos.position, 0))).where(eq(orderItems.orderId, id)).orderBy(asc(orderItems.listingId));
    const events = await tx.select({ id: orderEvents.id, status: orderEvents.toStatus, by: orderEvents.actorType, reason: orderEvents.reason, at: orderEvents.createdAt }).from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(asc(orderEvents.createdAt), asc(orderEvents.id));
    const parcels = await tx.select({ code: shipments.trackingCode, isReturn: shipments.isReturn }).from(shipments).where(eq(shipments.orderId, id));
    const [payout] = await tx.select({ status: payouts.status, amount: payouts.amount }).from(payouts).where(eq(payouts.orderId, id));
    return { ...o, items, events: events.filter(e => e.status !== 'DRAFT'), trackingCode: parcels.find(p => !p.isReturn)?.code ?? null, payout: payout ?? null, buyer: people.find(p => p.id === o.buyerId)!, seller: people.find(p => p.id === o.sellerId)! };
  });
  if (!found) return null;
  const buying = found.buyerId === userId;
  if (!buying && !found.events.some(e => e.status === 'CONFIRMED')) return null; // nothing to tell the seller yet
  // Members have no right to the address column. Only the buyer gets it, and only here.
  const [a] = buying ? await db.select({ address: orders.shippingAddress }).from(orders).where(and(eq(orders.id, id), eq(orders.buyerId, userId))) : [];
  return { ...found, buying, address: (a?.address as Address | undefined) ?? null };
}
export type OrderView = NonNullable<Awaited<ReturnType<typeof getOrder>>>;
/** The buyer's own running order for an item, so a second click leads back to it. */
export const runningOrder = (db: Database, buyerId: string, listingIds: string[]) => asUser(db, buyerId, async tx => {
  if (!listingIds.length) return null;
  const [o] = await tx.select({ id: orders.id }).from(orders).innerJoin(orderItems, eq(orderItems.orderId, orders.id)).where(and(eq(orders.buyerId, buyerId), eq(orderItems.active, true), inArray(orderItems.listingId, listingIds))).limit(1);
  return o?.id ?? null;
});
