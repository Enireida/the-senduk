import { and, eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sendCode } from '@/modules/identity/application/codes';
import { balances } from '@/modules/ledger/application/ledger';
import { blockMember } from '@/modules/messaging/application/conversations';
import { listNotifications } from '@/modules/notifications/application/notifications';
import { makeOffer, respondToOffer } from '@/modules/offers/application/offers';
import { confirmOrder, defaultAddress, placeOrder, priceBasket, saveAddress, type Source } from '@/modules/orders/application/checkout';
import { prepareShipment, recordScan, scanByStaff } from '@/modules/orders/application/delivery';
import { moveOrder, runDue } from '@/modules/orders/application/move';
import { getOrder, listOrders } from '@/modules/orders/application/read-orders';
import { handleRow, importSettlement } from '@/modules/orders/application/settlements';
import { orderStatuses } from '@/modules/orders/domain/order-machine';
import { mockCourier } from '@/modules/shipping/infrastructure/courier';
import { asUser } from '@/shared/db/client';
import { auditLog, listings, offers, orderEvents, orderItems, orders, orderStatus, payments, payouts, settings, settlementRows, shipments, users } from '@/shared/db/schema';
import { codeOf, makeListing, makeUser, open } from './helpers';

const { db, close } = open(), secret = 'x'.repeat(32), HOUR = 3600_000, header = 'tracking_code;collected;paid_to_seller;paid_to_platform\n';
const address = { fullName: 'Provë Prova', phone: '+355690000001', municipality: 'Korçë', locality: 'Korçë', street: '', landmark: 'Pranë parkut' };
let seller: string, buyer: string, staff: string, item: string;
beforeAll(async () => { staff = await makeUser(db); await db.update(users).set({ role: 'support' }).where(eq(users.id, staff)); });
beforeEach(async () => { [seller, buyer] = [await makeUser(db), await makeUser(db)]; item = await makeListing(db, seller); }); // 2000 + 300 shipping + 150 fee
afterAll(close);
const buy = (who = buyer, source: Source = { ids: [item] }, total = 2450, now?: Date) => placeOrder(db, mockCourier, who, source, address, total, now);
const placed = async (source?: Source, total?: number, now?: Date) => { const r = await buy(buyer, source, total, now); if ('problem' in r) throw new Error(r.problem); return r.orderId; };
const text = async (orderId: string) => { let code = ''; await sendCode({ db, secret, sms: { send: async () => {} } }, { kind: 'order', userId: buyer, target: orderId, phone: address.phone + orderId, ip: orderId, message: c => (code = c) }); return code; };
const confirmed = async (source?: Source, total?: number) => { const id = await placed(source, total); expect(await confirmOrder({ db, secret }, buyer, id, await text(id))).toBe('CONFIRMED'); return id; };
const shipped = async () => { const id = await confirmed(); expect(await prepareShipment(db, mockCourier, seller, id, address)).toBe('READY_TO_SHIP'); const code = await track(id); expect(await recordScan(db, code, { type: 'pickup' }, null)).toBe('IN_TRANSIT'); return { id, code }; };
const track = async (id: string) => (await db.select().from(shipments).where(and(eq(shipments.orderId, id), eq(shipments.isReturn, false))))[0]!.trackingCode;
const finished = async () => { const o = await shipped(); expect(await recordScan(db, o.code, { type: 'deliver', collected: 2450 }, null)).toBe('DELIVERED'); expect(await moveOrder(db, o.id, { type: 'complete' }, { actor: 'buyer', id: buyer })).toBe('COMPLETED'); return o; };
const status = async (id: string) => (await db.select({ s: orders.status }).from(orders).where(eq(orders.id, id)))[0]!.s, itemStatus = async (id = item) => (await db.select({ s: listings.status }).from(listings).where(eq(listings.id, id)))[0]!.s;
const books = async (id: string) => Object.fromEntries((await balances(db, id)).filter(b => b.balance).map(b => [b.account, b.balance]));
const types = async (id: string) => (await listNotifications(db, id)).map(n => n.type);

it('the state machine knows exactly the statuses of the database', () => expect([...orderStatuses].sort()).toEqual([...orderStatus.enumValues].sort()));
describe('buying', () => {
  it('20 buyers at the same moment make exactly one order', async () => {
    const buyers = await Promise.all(Array.from({ length: 20 }, () => makeUser(db))), r = await Promise.all(buyers.map(b => buy(b)));
    expect(r.filter(x => 'orderId' in x)).toHaveLength(1); expect(r.filter(x => 'problem' in x && x.problem === 'unavailable')).toHaveLength(19); expect(await itemStatus()).toBe('reserved'); expect(await db.select().from(orderItems).where(eq(orderItems.listingId, item))).toHaveLength(1);
  });
  it('charges what the page said or nothing', async () => {
    expect(await priceBasket(db, mockCourier, buyer, { ids: [item] }, 'Korçë')).toMatchObject({ total: 2450, fee: 150, shipping: { price: 300 } });
    expect(await buy(buyer, { ids: [item] }, 2449)).toEqual({ problem: 'price_changed' }); await db.update(listings).set({ price: 2500 }).where(eq(listings.id, item)); expect(await buy()).toEqual({ problem: 'price_changed' }); expect(await itemStatus()).toBe('active');
  });
  it('refuses own, draft, mixed, blocked and suspended', async () => {
    expect(await buy(seller)).toEqual({ problem: 'not_found' }); expect(await buy(buyer, { ids: [await makeListing(db, seller, 'draft')] })).toEqual({ problem: 'not_found' }); expect(await buy(buyer, { ids: [item, await makeListing(db, staff)] })).toEqual({ problem: 'not_found' }); expect(await buy(buyer, { ids: [] })).toEqual({ problem: 'not_found' });
    await blockMember(db, seller, buyer); expect(await buy()).toEqual({ problem: 'blocked' }); await db.update(users).set({ suspendedAt: new Date() }).where(eq(users.id, seller)); expect(await buy(await makeUser(db))).toEqual({ problem: 'unavailable' });
  });
  it('uses the agreed price while it holds, also for a bundle', async () => {
    const second = await makeListing(db, seller), made = await makeOffer(db, buyer, [item, second], 3001); if ('problem' in made) throw new Error(made.problem);
    const [o] = await db.select().from(offers).where(and(eq(offers.buyerId, buyer), eq(offers.status, 'open'))), source = { offerId: o!.id };
    expect(await buy(buyer, source)).toEqual({ problem: 'not_found' }); await respondToOffer(db, seller, o!.id, 'accept', null); expect(await buy(await makeUser(db), source)).toEqual({ problem: 'not_found' });
    expect(await priceBasket(db, mockCourier, buyer, source, 'Korçë', new Date(Date.now() + 49 * HOUR))).toEqual({ problem: 'offer_over' });
    const id = await placed(source, 3001 + 300 + 200), rows = await db.select().from(orderItems).where(eq(orderItems.orderId, id)); expect(rows.reduce((s, r) => s + r.price, 0)).toBe(3001); expect(await itemStatus(second)).toBe('reserved');
  });
  it('holds at most three unconfirmed orders per person', async () => { const more = await Promise.all([1, 2, 3, 4].map(() => makeListing(db, seller))); const r = await Promise.all(more.map(id => buy(buyer, { ids: [id] }))); expect(r.filter(x => 'orderId' in x)).toHaveLength(3); expect(r.filter(x => 'problem' in x && x.problem === 'too_many_waiting')).toHaveLength(1); });
  it('needs the code of this order, once, with few guesses', async () => {
    const id = await placed(), code = await text(id), wrong = code === '000000' ? '111111' : '000000'; expect(await confirmOrder({ db, secret }, seller, id, code)).toEqual({ problem: 'not_found' }); expect(await confirmOrder({ db, secret }, buyer, id, wrong)).toEqual({ problem: 'wrong_code' }); expect(await listOrders(db, seller, 'selling')).toEqual([]); expect(await getOrder(db, seller, id)).toBeNull();
    for (let i = 0; i < 4; i++) await confirmOrder({ db, secret }, buyer, id, wrong); expect(await confirmOrder({ db, secret }, buyer, id, code)).toEqual({ problem: 'code_expired' }); expect(await confirmOrder({ db, secret }, buyer, id, await text(id))).toBe('CONFIRMED'); expect(await types(seller)).toEqual(['order_new']); expect(await confirmOrder({ db, secret }, buyer, id, code)).toEqual({ problem: 'closed' });
  });
});
describe('time', () => {
  it('releases an unconfirmed item after 30 minutes and lets the next person buy', async () => {
    const id = await placed(undefined, undefined, new Date(Date.now() - HOUR)), next = await buy(await makeUser(db)); expect(next).toHaveProperty('orderId'); expect(await status(id)).toBe('EXPIRED'); expect(await types(buyer)).toEqual(['order_expired']);
  });
  it('cancels when the seller does not send, and finishes 48 hours after delivery, once', async () => {
    const id = await confirmed(); expect((await runDue(db, { userId: buyer }, new Date(Date.now() + 71 * HOUR))).moved).toBe(0); const both = await Promise.all([1, 2, 3].map(() => runDue(db, { userId: buyer }, new Date(Date.now() + 73 * HOUR)))); expect(both.reduce((s, r) => s + r.moved, 0)).toBe(1); expect(await status(id)).toBe('CANCELLED'); expect(await itemStatus()).toBe('hidden'); expect(await types(seller)).toEqual(['order_cancelled', 'order_new']);
    item = await makeListing(db, seller); const o = await shipped(); await recordScan(db, o.code, { type: 'deliver', collected: 2450 }, null); expect((await runDue(db, { userId: seller }, new Date(Date.now() + 47 * HOUR))).moved).toBe(0); expect((await runDue(db, { userId: seller }, new Date(Date.now() + 49 * HOUR))).moved).toBe(1); expect(await status(o.id)).toBe('COMPLETED');
  });
});
describe('delivery and books', () => {
  it('delivered, completed, settled: nothing is left open', async () => {
    const { id, code } = await shipped(); for (const collected of [2449, 0]) expect(await recordScan(db, code, { type: 'deliver', collected }, null)).toEqual({ problem: 'wrong_amount' });
    const twice = await Promise.all([1, 2].map(() => recordScan(db, code, { type: 'deliver', collected: 2450 }, null))); expect(twice.filter(r => r === 'DELIVERED')).toHaveLength(1); expect(await books(id)).toEqual({ 'courier:mock:owes': 2450, 'courier:mock:earned': -300, 'seller:held': -2000, 'platform:income': -150 });
    await moveOrder(db, id, { type: 'complete' }, { actor: 'buyer', id: buyer }); expect(await books(id)).toMatchObject({ 'seller:due': -2000 }); expect(await itemStatus()).toBe('sold'); expect((await db.select().from(payments).where(eq(payments.orderId, id)))[0]).toMatchObject({ status: 'collected', amount: 2450 });
    expect(await importSettlement(db, staff, 'mock', `${header}${code};2450;2000;150`, '2026-12-27')).toEqual({ matched: 1, different: 0 }); expect(await books(id)).toEqual({ 'platform:bank': 150, 'platform:income': -150 }); expect((await db.select().from(payouts).where(eq(payouts.orderId, id)))[0]!.status).toBe('paid'); expect(await types(seller)).toContain('payout_paid');
    expect((await db.select().from(orderEvents).where(eq(orderEvents.orderId, id)))).toHaveLength(6);
  });
  it('refused and returned: only the two trips cost something', async () => {
    const { id, code } = await shipped(); expect(await recordScan(db, code, { type: 'refuse', reason: 'not_home' }, null)).toBe('REFUSED'); expect(await books(id)).toEqual({ 'courier:mock:earned': -300, 'platform:shipping_cost': 300 }); expect(await itemStatus()).toBe('reserved');
    await recordScan(db, code, { type: 'return_start' }, null); expect(await recordScan(db, code, { type: 'return_done' }, null)).toBe('RETURNED'); expect(await books(id)).toEqual({ 'courier:mock:earned': -600, 'platform:shipping_cost': 600 }); expect(await itemStatus()).toBe('hidden'); expect((await db.select().from(payments).where(eq(payments.orderId, id)))[0]!.status).toBe('cancelled');
  });
  it('charges the seller instead when that is the setting', async () => {
    const { id, code } = await shipped(); await db.transaction(async tx => { await tx.update(settings).set({ value: 'seller' }).where(eq(settings.key, 'refused_shipping_payer')); }); await recordScan(db, code, { type: 'refuse', reason: 'other' }, null); await db.update(settings).set({ value: 'platform' }).where(eq(settings.key, 'refused_shipping_payer'));
    expect(await books(id)).toEqual({ 'courier:mock:earned': -300, 'seller:due': 300 });
  });
  it('lost: a claim for the seller, and the item cannot be sold again', async () => { const { id, code } = await shipped(); await recordScan(db, code, { type: 'lose' }, null); expect(await books(id)).toEqual({ 'courier:mock:claims': 2000, 'seller:held': -2000 }); expect(await itemStatus()).toBe('sold'); expect(await buy(await makeUser(db))).toEqual({ problem: 'unavailable' }); expect(await codeOf(db.insert(orderItems).values({ orderId: id, listingId: item, title: 'x', price: 1 }))).toBe('23505'); });
  it('cancel or pick up, never both', async () => { const id = await confirmed(); await prepareShipment(db, mockCourier, seller, id, address); const r = await Promise.all([moveOrder(db, id, { type: 'cancel', reason: 'other' }, { actor: 'buyer', id: buyer }), recordScan(db, await track(id), { type: 'pickup' }, null)]); expect(r.filter(x => typeof x === 'string')).toHaveLength(1); });
});
describe('settlement', () => {
  it('flags every kind of difference and pays only what agrees', async () => {
    const good = await finished(); item = await makeListing(db, seller); const less = await finished(); item = await makeListing(db, seller); const early = await shipped(); await recordScan(db, early.code, { type: 'deliver', collected: 2450 }, null);
    const file = `${header}${good.code};2450;2000;150\n${less.code};2450;1900;150\n${early.code};2450;2000;150\nMOCK-NOBODY${good.code.slice(-4)};1;1;1`; expect(await importSettlement(db, staff, 'mock', file, '2026-12-27')).toEqual({ matched: 1, different: 3 });
    expect(await importSettlement(db, staff, 'mock', file.replaceAll('\n', '\r\n') + '\n', '2026-12-28')).toEqual({ problem: 'already_imported' }); expect(await importSettlement(db, staff, 'mock', 'x', '2026-12-28')).toEqual({ badLines: [1] });
    const row = async (id: string) => (await db.select().from(settlementRows).where(eq(settlementRows.orderId, id)))[0]!; expect([await row(good.id), await row(less.id), await row(early.id)].map(r => [r.status, r.note])).toEqual([['matched', null], ['mismatched', 'seller'], ['mismatched', 'not_completed']]); expect(await books(less.id)).toMatchObject({ 'courier:mock:owes': 2450, 'seller:due': -2000 });
    const wait = await row(early.id); expect(await handleRow(db, staff, wait.id, { kind: 'check' })).toBe('still_different'); await moveOrder(db, early.id, { type: 'complete' }, { actor: 'buyer', id: buyer }); const r = await Promise.all([1, 2].map(() => handleRow(db, staff, wait.id, { kind: 'check' }))); expect(r.sort()).toEqual(['matched', 'not_found']); expect(await books(early.id)).toEqual({ 'platform:bank': 150, 'platform:income': -150 });
    expect(await handleRow(db, staff, (await row(less.id)).id, { kind: 'close', note: 'U sqarua me korrierin' })).toBe('closed'); expect(await books(less.id)).toMatchObject({ 'courier:mock:owes': 2450 }); // closing a line never hides a debt
    expect(await importSettlement(db, staff, 'mock', `${header}${good.code};2450;2000;149`, '2026-12-29')).toEqual({ matched: 0, different: 1 });
  });
  it('is for staff only, and leaves a trace', async () => { const { code } = await shipped(); await expect(importSettlement(db, seller, 'mock', `${header}a-1;1;1;1`, '2026-12-27')).rejects.toThrow('Staff only'); await expect(scanByStaff(db, seller, code, { type: 'lose' })).rejects.toThrow('Staff only'); expect(await scanByStaff(db, staff, code, { type: 'deliver', collected: 2450 })).toBe('DELIVERED'); expect(await db.select().from(auditLog).where(and(eq(auditLog.targetId, code), eq(auditLog.action, 'courier.deliver')))).toHaveLength(1); });
});
describe('privacy and rules', () => {
  it('shows the address to the buyer only, and the order to nobody else', async () => {
    const id = await confirmed(); expect((await getOrder(db, buyer, id))!.address).toEqual(address); expect((await getOrder(db, seller, id))!.address).toBeNull(); expect(JSON.stringify(await getOrder(db, seller, id))).not.toContain('Prova'); expect(await getOrder(db, staff, id)).toBeNull();
    await prepareShipment(db, mockCourier, seller, id, address); expect(await codeOf(asUser(db, buyer, tx => tx.select({ p: shipments.pickupAddress }).from(shipments)))).toBe('42501'); expect(await asUser(db, staff, tx => tx.select({ id: shipments.id }).from(shipments))).toEqual([]);
  });
  it('nobody acts for the other side', async () => { const id = await confirmed(); expect(await moveOrder(db, id, { type: 'cancel', reason: 'other' }, { actor: 'buyer', id: seller })).toEqual({ problem: 'not_found' }); expect(await prepareShipment(db, mockCourier, buyer, id, address)).toEqual({ problem: 'not_found' }); expect(await moveOrder(db, id, { type: 'cancel', reason: 'damaged' }, { actor: 'seller', id: seller })).toBe('CANCELLED'); expect(await itemStatus()).toBe('hidden'); });
  it('never changes the price of an order', async () => { const id = await placed(); expect(await codeOf(db.update(orders).set({ total: 1, itemsTotal: 1 }).where(eq(orders.id, id)))).not.toBe('ok'); expect(await codeOf(db.update(orders).set({ buyerId: seller }).where(eq(orders.id, id)))).toBe('23001'); expect(await codeOf(db.update(orders).set({ status: 'COMPLETED' }).where(eq(orders.id, id)))).toBe('23001'); });
  it('remembers one default address', async () => { await saveAddress(db, buyer, address); await saveAddress(db, buyer, { ...address, landmark: 'Pranë urës' }); expect((await defaultAddress(db, buyer))!.landmark).toBe('Pranë urës'); expect(await defaultAddress(db, seller)).toBeNull(); });
  it('the whole ledger sums to zero', async () => { const [r] = await db.execute<{ sum: string }>(sql`select coalesce(sum(amount), 0)::text as sum from ledger_entries where transaction_id in (select id from ledger_transactions where order_id is not null)`); expect(r!.sum).toBe('0'); expect(await db.select().from(orders).where(and(inArray(orders.status, ['COMPLETED']), eq(orders.buyerId, buyer)))).toEqual([]); });
});
