import { randomInt } from 'node:crypto';
import { and, asc, count, eq, gt, inArray, isNull } from 'drizzle-orm';
import { checkCode } from '@/modules/identity/application/codes';
import { areBlocked } from '@/modules/messaging/application/conversations';
import { feeRules } from '@/modules/offers/application/bundles';
import { MAX_BUNDLE } from '@/modules/offers/domain/offer';
import type { Courier, Parcel, Quote } from '@/modules/shipping/application/ports';
import { buyerFee } from '@/shared/money';
import { asUser, type Database, type Tx } from '@/shared/db/client';
import { addresses, listings, offerItems, offers, orderItems, orders, settings, users, verifications } from '@/shared/db/schema';
import type { Address } from '../domain/address';
import { splitTotal } from '../domain/order-machine';
import { applyMove, moveOrder, type MoveResult, runDue } from './move';

/** What is being bought: chosen items at their price, or an accepted offer at the agreed one. */
export type Source = { ids: string[] } | { offerId: string };
export type BasketProblem = 'not_found' | 'unavailable' | 'blocked' | 'offer_over';
export type Basket = { ids: string[]; offerId: string | null; sellerId: string; items: { id: string; title: string; price: number }[]; listTotal: number; itemsTotal: number; parcel: Parcel; from: string };
const sizes: Parcel[] = ['small', 'medium', 'large'];

async function readBasket(tx: Tx, buyerId: string, source: Source, now: Date, lock: boolean): Promise<Basket | { problem: BasketProblem }> {
  let ids = 'ids' in source ? [...new Set(source.ids)].sort() : [], agreed: number | null = null, offerId: string | null = null;
  if ('offerId' in source) {
    const [o] = await tx.select().from(offers).where(and(eq(offers.id, source.offerId), eq(offers.buyerId, buyerId), eq(offers.status, 'accepted')));
    if (!o) return { problem: 'not_found' };
    if (o.expiresAt <= now) return { problem: 'offer_over' };
    const parts = await tx.select({ id: offerItems.listingId }).from(offerItems).where(eq(offerItems.offerId, o.id));
    ids = parts.length ? parts.map(p => p.id).sort() : [o.listingId]; agreed = o.amount; offerId = o.id;
  }
  if (!ids.length || ids.length > MAX_BUNDLE) return { problem: 'not_found' };
  const q = tx.select().from(listings).where(inArray(listings.id, ids)).orderBy(asc(listings.id)), rows = lock ? await q.for('update') : await q, [first] = rows;
  if (!first || rows.length !== ids.length || rows.some(r => r.sellerId !== first.sellerId || r.sellerId === buyerId || r.status === 'draft')) return { problem: 'not_found' };
  if (rows.some(r => r.status !== 'active')) return { problem: 'unavailable' };
  const [seller] = await tx.select({ suspendedAt: users.suspendedAt, deletedAt: users.deletedAt }).from(users).where(eq(users.id, first.sellerId));
  if (!seller || seller.suspendedAt || seller.deletedAt) return { problem: 'unavailable' };
  if (await areBlocked(tx, buyerId, first.sellerId)) return { problem: 'blocked' };
  const listTotal = rows.reduce((sum, r) => sum + r.price!, 0), itemsTotal = agreed === null ? listTotal : Math.min(agreed, listTotal), prices = splitTotal(itemsTotal, rows.map(r => r.price!));
  return { ids, offerId, sellerId: first.sellerId, listTotal, itemsTotal, items: rows.map((r, i) => ({ id: r.id, title: r.title, price: prices[i]! })), parcel: sizes[Math.max(...rows.map(r => sizes.indexOf(r.parcelSize!)))]!, from: first.city! };
}
export type Priced = { basket: Basket; shipping: Quote; fee: number; total: number };
export async function priceBasket(db: Database, courier: Courier, buyerId: string, source: Source, to: string, now = new Date()): Promise<Priced | { problem: BasketProblem | 'no_route' }> {
  const basket = await db.transaction(tx => readBasket(tx, buyerId, source, now, false));
  if ('problem' in basket) return basket;
  const shipping = await courier.quote({ from: basket.from, to, parcel: basket.parcel });
  if (!shipping) return { problem: 'no_route' };
  const fee = buyerFee(basket.itemsTotal, await feeRules(db));
  return { basket, shipping, fee, total: basket.itemsTotal + shipping.price + fee };
}
/** Easy to read aloud: no 0, O, 1, I or L. */
const newNumber = () => Array.from({ length: 8 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('');
export const MAX_WAITING = 3;
export type PlaceProblem = BasketProblem | 'no_route' | 'price_changed' | 'too_many_waiting';

/** Reserves the items and creates one order. `expected` is the total the person saw: they never owe a different one. */
export async function placeOrder(db: Database, courier: Courier, buyerId: string, source: Source, address: Address, expected: number, now = new Date()): Promise<{ orderId: string } | { problem: PlaceProblem }> {
  if ('ids' in source) for (const listingId of source.ids.slice(0, MAX_BUNDLE)) await runDue(db, { listingId }, now); // frees items whose reservation is over
  const priced = await priceBasket(db, courier, buyerId, source, address.municipality, now);
  if ('problem' in priced) return priced;
  if (priced.total !== expected) return { problem: 'price_changed' };
  const rules = await feeRules(db);
  return db.transaction(async tx => {
    // One checkout at a time per buyer, so parallel requests cannot pass the limit together.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, buyerId)).for('no key update');
    const [waiting] = await tx.select({ n: count() }).from(orders).where(and(eq(orders.buyerId, buyerId), eq(orders.status, 'AWAITING_CONFIRMATION'), gt(orders.deadlineAt, now)));
    if (waiting!.n >= MAX_WAITING) return { problem: 'too_many_waiting' };
    const b = await readBasket(tx, buyerId, source, now, true);
    if ('problem' in b) return b;
    if (b.itemsTotal !== priced.basket.itemsTotal || b.parcel !== priced.basket.parcel || b.from !== priced.basket.from) return { problem: 'price_changed' };
    const [bps] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, 'seller_commission_bps'));
    if (!Number.isSafeInteger(bps?.value) || (bps!.value as number) < 0) throw new Error('Setting seller_commission_bps is missing');
    const [o] = await tx.insert(orders).values({ number: newNumber(), buyerId, sellerId: b.sellerId, offerId: b.offerId, paymentMethod: 'cod', itemsTotal: b.itemsTotal, shippingTotal: priced.shipping.price, buyerFee: priced.fee, sellerCommission: Math.floor((b.itemsTotal * (bps!.value as number) + 5000) / 10000), total: expected, feeRules: rules, shippingAddress: address }).returning();
    await tx.insert(orderItems).values(b.items.map(i => ({ orderId: o!.id, listingId: i.id, title: i.title, price: i.price })));
    const r = await applyMove(tx, o!, { type: 'place' }, { actor: 'buyer', id: buyerId }, now);
    if (typeof r !== 'string') throw new Error(`New order refused: ${r.problem}`);
    const [placed] = await tx.select({ until: orders.deadlineAt }).from(orders).where(eq(orders.id, o!.id));
    await tx.update(listings).set({ status: 'reserved', reservedUntil: placed!.until }).where(inArray(listings.id, b.ids));
    return { orderId: o!.id };
  });
}
/** The buyer typed the code from the text message. */
export async function confirmOrder(deps: { db: Database; secret: string }, buyerId: string, orderId: string, code: string, now = new Date()): Promise<MoveResult | { problem: 'code_expired' }> {
  const [mine] = await deps.db.select({ status: orders.status }).from(orders).where(and(eq(orders.id, orderId), eq(orders.buyerId, buyerId)));
  if (!mine) return { problem: 'not_found' };
  if (mine.status !== 'AWAITING_CONFIRMATION') return { problem: 'closed' };
  const r = await checkCode(deps, { kind: 'order', userId: buyerId, target: orderId, code });
  if (r === 'expired') return { problem: 'code_expired' };
  if (r === 'wrong_code') return { problem: 'wrong_code' };
  return moveOrder(deps.db, orderId, { type: 'confirm', codeValid: true }, { actor: 'buyer', id: buyerId }, now, async tx => { await tx.update(verifications).set({ usedAt: now }).where(and(eq(verifications.id, r.id), isNull(verifications.usedAt))); });
}
export const defaultAddress = (db: Database, userId: string): Promise<Address | null> => asUser(db, userId, async tx => {
  const [a] = await tx.select({ fullName: addresses.fullName, phone: addresses.phone, municipality: addresses.municipality, locality: addresses.locality, street: addresses.street, landmark: addresses.landmark }).from(addresses).where(and(eq(addresses.userId, userId), eq(addresses.isDefault, true)));
  return a ?? null;
});
export const saveAddress = (db: Database, userId: string, a: Address) => asUser(db, userId, async tx => {
  const old = await tx.update(addresses).set(a).where(and(eq(addresses.userId, userId), eq(addresses.isDefault, true))).returning({ id: addresses.id });
  if (!old.length) await tx.insert(addresses).values({ ...a, userId, isDefault: true }).onConflictDoNothing();
});
