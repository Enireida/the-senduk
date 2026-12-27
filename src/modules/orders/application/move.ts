import { and, asc, eq, inArray, lte, or, sql } from 'drizzle-orm';
import { post } from '@/modules/ledger/application/ledger';
import { completed, delivered, lost, type Sale, type ShippingPayer, unpaidTrip } from '@/modules/ledger/domain/postings';
import { notify, type NotificationType } from '@/modules/notifications/application/notifications';
import type { Database, Tx } from '@/shared/db/client';
import { listings, orderEvents, orderItems, orders, payments, payouts, profiles, settings, shipments } from '@/shared/db/schema';
import { type Actor, freesItems, itemsAfter, type OrderEvent, type OrderProblem, type OrderStatus, type Timing, transition, whenOver } from '../domain/order-machine';

export type OrderRow = typeof orders.$inferSelect;
export type Who = { actor: Actor; id: string | null };
async function setting<T>(tx: Tx, key: string, ok: (v: unknown) => boolean): Promise<T> {
  const [s] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, key));
  if (!ok(s?.value)) throw new Error(`Setting ${key} is missing or wrong`);
  return s!.value as T;
}
const whole = (v: unknown) => Number.isSafeInteger(v) && (v as number) > 0;
export const timing = async (tx: Tx): Promise<Timing> => ({ reservationMinutes: await setting(tx, 'reservation_minutes', whole), dispatchDays: await setting(tx, 'dispatch_days_cod', whole), disputeHours: await setting(tx, 'dispute_window_hours', whole) });

/** Applies one event to a locked order: status, history, items, books, payment and notices, all or nothing. Nothing else may change a status. */
export async function applyMove(tx: Tx, o: OrderRow, event: OrderEvent, who: Who, now: Date): Promise<OrderStatus | { problem: OrderProblem }> {
  const move = transition(o, event, who.actor, now, await timing(tx));
  if ('problem' in move) return move;
  const { to } = move, reason = 'reason' in event ? event.reason : null;
  await tx.execute(sql`select set_config('app.order_transition', 'on', true)`);
  const changed = await tx.update(orders).set({ status: to, version: o.version + 1, deadlineAt: move.deadline }).where(and(eq(orders.id, o.id), eq(orders.version, o.version))).returning({ id: orders.id });
  await tx.execute(sql`select set_config('app.order_transition', 'off', true)`);
  if (changed.length !== 1) throw new Error(`Order ${o.id} changed while it was locked`);
  await tx.insert(orderEvents).values({ orderId: o.id, fromStatus: o.status, toStatus: to, actorType: who.actor, actorId: who.id, reason });

  const items = await tx.select({ id: orderItems.listingId, title: orderItems.title }).from(orderItems).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.listingId)), ids = items.map(i => i.id);
  if (freesItems(to)) await tx.update(orderItems).set({ active: false }).where(eq(orderItems.orderId, o.id));
  const next = itemsAfter(to, who.actor);
  if (next) { await tx.select({ id: listings.id }).from(listings).where(inArray(listings.id, ids)).orderBy(asc(listings.id)).for('update'); await tx.update(listings).set({ status: next, reservedUntil: null }).where(and(inArray(listings.id, ids), eq(listings.status, 'reserved'))); }
  if (to === 'CONFIRMED') await tx.update(listings).set({ reservedUntil: null }).where(inArray(listings.id, ids));

  await settlePayment(tx, o, to);
  await keepBooks(tx, o, to);
  await tell(tx, o, to, who, items[0]!.title);
  return to;
}
async function settlePayment(tx: Tx, o: OrderRow, to: OrderStatus) {
  const [had] = await tx.select({ id: payments.id }).from(payments).where(eq(payments.orderId, o.id));
  if (to === 'CONFIRMED') await tx.insert(payments).values({ orderId: o.id, provider: 'cod', status: 'collect_on_delivery', amount: o.total, currency: o.currency });
  else if (had && to === 'DELIVERED') await tx.update(payments).set({ status: 'collected' }).where(eq(payments.id, had.id));
  else if (had && ['CANCELLED', 'REFUSED', 'LOST'].includes(to)) await tx.update(payments).set({ status: 'cancelled' }).where(eq(payments.id, had.id));
}
async function keepBooks(tx: Tx, o: OrderRow, to: OrderStatus) {
  if (!['DELIVERED', 'COMPLETED', 'REFUSED', 'RETURNED', 'LOST'].includes(to)) return;
  const [s] = await tx.select({ provider: shipments.provider }).from(shipments).where(and(eq(shipments.orderId, o.id), eq(shipments.isReturn, false)));
  if (!s) throw new Error(`Order ${o.id} moved without a shipment`);
  const sale = saleOf(o, s.provider), write = (kind: string, entries: Parameters<typeof post>[1]['entries']) => post(tx, { key: `${kind}:${o.id}`, kind, orderId: o.id, entries });
  if (to === 'DELIVERED') await write('delivered', delivered(sale));
  if (to === 'LOST') await write('lost', lost(sale));
  if (to === 'REFUSED' || to === 'RETURNED') await write(to === 'REFUSED' ? 'refused' : 'returned', unpaidTrip(sale, await setting<ShippingPayer>(tx, 'refused_shipping_payer', v => v === 'platform' || v === 'seller')));
  if (to === 'COMPLETED') { await write('completed', completed(sale)); await tx.insert(payouts).values({ orderId: o.id, sellerId: o.sellerId, provider: s.provider, amount: o.itemsTotal - o.sellerCommission, currency: o.currency }); }
}
export const saleOf = (o: OrderRow, courier: string): Sale => ({ courier, sellerId: o.sellerId, items: o.itemsTotal, shipping: o.shippingTotal, fee: o.buyerFee, commission: o.sellerCommission });
/** Who hears about it. Whoever did it does not, and a seller never hears about an order that was not confirmed. */
async function tell(tx: Tx, o: OrderRow, to: OrderStatus, who: Who, title: string) {
  const buyer = o.buyerId, seller = o.sellerId, news: Partial<Record<OrderStatus, [NotificationType, string[]]>> = {
    CONFIRMED: ['order_new', [seller]], IN_TRANSIT: ['order_shipped', [buyer]], DELIVERED: ['order_delivered', [buyer]], COMPLETED: ['order_completed', [seller]], EXPIRED: ['order_expired', [buyer]],
    REFUSED: ['order_refused', [seller]], RETURNED: ['order_returned', [seller]], LOST: ['order_lost', [buyer, seller]], CANCELLED: ['order_cancelled', o.status === 'AWAITING_CONFIRMATION' ? [] : [buyer, seller]]
  }, [type, people] = news[to] ?? [null, []];
  if (!type) return;
  const [b] = await tx.select({ username: profiles.username }).from(profiles).where(eq(profiles.userId, buyer));
  for (const id of people) if (id !== who.id) await notify(tx, id, type, { title, orderId: o.id, number: o.number, username: b!.username });
}

export type MoveResult = OrderStatus | { problem: OrderProblem | 'not_found' };
/** Locks the order, checks that the person belongs to it, then applies the event. `extra` writes in the same transaction. */
export const moveOrder = (db: Database, orderId: string, event: OrderEvent, who: Who, now = new Date(), extra?: (tx: Tx, o: OrderRow) => Promise<void>): Promise<MoveResult> => db.transaction(async tx => {
  const [o] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
  if (!o || (who.actor === 'buyer' && o.buyerId !== who.id) || (who.actor === 'seller' && o.sellerId !== who.id)) return { problem: 'not_found' };
  const r = await applyMove(tx, o, event, who, now);
  if (typeof r === 'string') await extra?.(tx, o);
  return r;
});

/** Moves every order whose time is over. Safe to run twice or in parallel: the second run finds nothing to do. */
export async function runDue(db: Database, scope: { userId: string } | { listingId: string } | 'all', now = new Date()): Promise<{ moved: number; failed: string[] }> {
  const whose = scope === 'all' ? undefined : 'userId' in scope ? or(eq(orders.buyerId, scope.userId), eq(orders.sellerId, scope.userId)) : inArray(orders.id, db.select({ id: orderItems.orderId }).from(orderItems).where(eq(orderItems.listingId, scope.listingId)));
  const due = await db.select({ id: orders.id, status: orders.status }).from(orders).where(and(inArray(orders.status, ['AWAITING_CONFIRMATION', 'AWAITING_PAYMENT', 'CONFIRMED', 'READY_TO_SHIP', 'DELIVERED']), lte(orders.deadlineAt, now), whose)).orderBy(asc(orders.deadlineAt)).limit(200);
  let moved = 0; const failed: string[] = [];
  for (const o of due) {
    try { if (typeof (await moveOrder(db, o.id, whenOver(o.status)!, { actor: 'system', id: null }, now)) === 'string') moved++; }
    catch (e) { failed.push(o.id); console.error('Order could not be moved', o.id, e instanceof Error ? e.message : e); } // one bad order must not stop the others
  }
  return { moved, failed };
}
