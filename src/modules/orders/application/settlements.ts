import { createHash } from 'node:crypto';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { requireStaff } from '@/modules/identity/application/staff';
import { post } from '@/modules/ledger/application/ledger';
import { settled } from '@/modules/ledger/domain/postings';
import { notify } from '@/modules/notifications/application/notifications';
import { compare, type Difference, readSettlement, settlementHeader, type SettlementLine } from '@/modules/shipping/domain/settlement';
import type { Database, Tx } from '@/shared/db/client';
import { auditLog, courierSettlements, orderItems, orders, payouts, settlementRows, shipments } from '@/shared/db/schema';
import { saleOf } from './move';

/** Compares one line with our own records and, when everything agrees, closes the sale in the books. */
async function judge(tx: Tx, provider: string, line: SettlementLine): Promise<{ orderId: string | null; difference: Difference | null }> {
  const [s] = await tx.select({ orderId: shipments.orderId }).from(shipments).where(and(eq(shipments.trackingCode, line.trackingCode), eq(shipments.provider, provider), eq(shipments.isReturn, false)));
  if (!s) return { orderId: null, difference: compare(line, null) };
  const [o] = await tx.select().from(orders).where(eq(orders.id, s.orderId)).for('update'), [p] = await tx.select().from(payouts).where(eq(payouts.orderId, s.orderId)).for('update');
  const difference = compare(line, { status: o!.status, total: o!.total, seller: o!.itemsTotal - o!.sellerCommission, platform: o!.buyerFee + o!.sellerCommission, paid: p?.status === 'paid' });
  if (difference) return { orderId: o!.id, difference };
  await post(tx, { key: `settled:${o!.id}`, kind: 'settled', orderId: o!.id, entries: settled(saleOf(o!, provider)) });
  await tx.update(payouts).set({ status: 'paid', paidAt: new Date() }).where(eq(payouts.orderId, o!.id));
  const [item] = await tx.select({ title: orderItems.title }).from(orderItems).where(eq(orderItems.orderId, o!.id)).orderBy(asc(orderItems.listingId)).limit(1);
  await notify(tx, o!.sellerId, 'payout_paid', { title: item!.title, orderId: o!.id, number: o!.number, amount: String(p!.amount) });
  return { orderId: o!.id, difference: null };
}
const stateOf = (d: Difference | null) => (d === null ? 'matched' : d === 'unknown_parcel' ? 'unknown' : 'mismatched');
export type ImportResult = { matched: number; different: number } | { problem: 'already_imported' } | { badLines: number[] };
/** The same file can be imported only once. Lines are handled in one order, so two imports never wait for each other. */
export async function importSettlement(db: Database, staffId: string, provider: string, text: string, periodEnd: string): Promise<ImportResult> {
  const read = readSettlement(text);
  if ('badLines' in read) return read;
  return db.transaction(async tx => {
    await requireStaff(tx, staffId);
    const canonical = read.lines.map(l => Object.values(l).join(';')).sort().join('\n');
    const [file] = await tx.insert(courierSettlements).values({ provider, fileHash: createHash('sha256').update(`${provider}\n${canonical}`).digest('hex'), periodEnd, importedBy: staffId }).onConflictDoNothing().returning({ id: courierSettlements.id });
    if (!file) return { problem: 'already_imported' };
    let matched = 0;
    for (const line of [...read.lines].sort((a, b) => (a.trackingCode < b.trackingCode ? -1 : 1))) {
      const { orderId, difference } = await judge(tx, provider, line);
      if (!difference) matched++;
      await tx.insert(settlementRows).values({ settlementId: file.id, ...line, orderId, status: stateOf(difference), note: difference });
    }
    await tx.insert(auditLog).values({ actorId: staffId, action: 'settlement.import', targetType: 'settlement', targetId: file.id, details: { lines: read.lines.length, matched } });
    return { matched, different: read.lines.length - matched };
  });
}
/** `check` compares again, for example after the buyer's time is over. `close` files the line with a note and moves no money in the books. */
export const handleRow = (db: Database, staffId: string, rowId: string, how: { kind: 'check' } | { kind: 'close'; note: string }): Promise<'matched' | 'closed' | 'still_different' | 'not_found'> => db.transaction(async tx => {
  await requireStaff(tx, staffId);
  const [r] = await tx.select({ row: settlementRows, provider: courierSettlements.provider }).from(settlementRows).innerJoin(courierSettlements, eq(courierSettlements.id, settlementRows.settlementId)).where(and(eq(settlementRows.id, rowId), inArray(settlementRows.status, ['mismatched', 'unknown']))).for('update', { of: settlementRows });
  if (!r) return 'not_found';
  const log = (action: string, details: object) => tx.insert(auditLog).values({ actorId: staffId, action, targetType: 'settlement_row', targetId: rowId, details });
  if (how.kind === 'close') { await tx.update(settlementRows).set({ status: 'resolved', note: how.note }).where(eq(settlementRows.id, rowId)); await log('settlement.close', { was: r.row.note, note: how.note }); return 'closed'; }
  const { orderId, difference } = await judge(tx, r.provider, r.row);
  await tx.update(settlementRows).set({ status: stateOf(difference), note: difference, orderId }).where(eq(settlementRows.id, rowId));
  await log('settlement.check', { was: r.row.note, now: difference });
  return difference ? 'still_different' : 'matched';
});
export const openRows = (db: Database, staffId: string) => db.transaction(async tx => {
  await requireStaff(tx, staffId);
  return tx.select({ row: settlementRows, number: orders.number, total: orders.total, items: orders.itemsTotal, commission: orders.sellerCommission, fee: orders.buyerFee }).from(settlementRows).leftJoin(orders, eq(orders.id, settlementRows.orderId)).where(inArray(settlementRows.status, ['mismatched', 'unknown'])).orderBy(desc(settlementRows.id)).limit(100);
});
/** MOCK. The file an honest courier would send for every finished sale that is not settled yet. */
export async function mockSettlementFile(db: Database): Promise<string> {
  const rows = await db.select({ o: orders, code: shipments.trackingCode }).from(payouts).innerJoin(orders, eq(orders.id, payouts.orderId)).innerJoin(shipments, and(eq(shipments.orderId, orders.id), eq(shipments.isReturn, false))).where(and(eq(payouts.status, 'pending'), eq(shipments.provider, 'mock'))).orderBy(asc(shipments.trackingCode)).limit(200);
  return [settlementHeader, ...rows.map(({ o, code }) => [code, o.total, o.itemsTotal - o.sellerCommission, o.buyerFee + o.sellerCommission].join(';'))].join('\n');
}
