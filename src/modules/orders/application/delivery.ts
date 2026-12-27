import { and, asc, eq, inArray } from 'drizzle-orm';
import { requireStaff } from '@/modules/identity/application/staff';
import type { Courier, Parcel } from '@/modules/shipping/application/ports';
import type { Database } from '@/shared/db/client';
import { auditLog, listings, orderItems, orders, shipmentEvents, shipments } from '@/shared/db/schema';
import type { Address } from '../domain/address';
import type { OrderEvent, OrderProblem, Reason } from '../domain/order-machine';
import { moveOrder, type MoveResult } from './move';

/** The seller has the parcel ready. The courier is asked first, outside the transaction; asking twice gives the same parcel. */
export async function prepareShipment(db: Database, courier: Courier, sellerId: string, orderId: string, pickup: Address, now = new Date()): Promise<MoveResult> {
  const [o] = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.sellerId, sellerId)));
  if (!o) return { problem: 'not_found' };
  if (o.status !== 'CONFIRMED') return { problem: 'closed' };
  const parts = await db.select({ size: listings.parcelSize }).from(orderItems).innerJoin(listings, eq(listings.id, orderItems.listingId)).where(eq(orderItems.orderId, orderId)), order: Parcel[] = ['small', 'medium', 'large'];
  const { trackingCode } = await courier.createShipment({ reference: orderId, pickup, delivery: o.shippingAddress as Address, parcel: order[Math.max(...parts.map(p => order.indexOf(p.size!)))]!, collect: o.total });
  return moveOrder(db, orderId, { type: 'label' }, { actor: 'seller', id: sellerId }, now, async tx => { await tx.insert(shipments).values({ orderId, provider: courier.id, trackingCode, method: 'door_to_door', codAmount: o.total, pickupAddress: pickup }); });
}
export type Scan = { type: 'pickup' } | { type: 'deliver'; collected: number } | { type: 'refuse'; reason: Reason } | { type: 'lose' } | { type: 'return_start' } | { type: 'return_done' };
const shipmentStatus = { pickup: 'picked_up', deliver: 'delivered', refuse: 'refused', lose: 'lost', return_start: 'returning', return_done: 'returned' } as const;
/** One courier scan. Repeated and out-of-order scans change nothing. A real courier's messages will come through here too. */
export async function recordScan(db: Database, trackingCode: string, scan: Scan, actorId: string | null, now = new Date()): Promise<MoveResult> {
  const [s] = await db.select().from(shipments).where(eq(shipments.trackingCode, trackingCode));
  if (!s || s.isReturn) return { problem: 'not_found' };
  const status = shipmentStatus[scan.type];
  return moveOrder(db, s.orderId, scan as OrderEvent, { actor: 'courier', id: actorId }, now, async tx => {
    let parcel = s.id;
    if (scan.type === 'return_start') { const [back] = await tx.insert(shipments).values({ orderId: s.orderId, provider: s.provider, trackingCode: `${s.trackingCode}-R`, isReturn: true, method: s.method, status }).returning({ id: shipments.id }); parcel = back!.id; }
    else if (scan.type === 'return_done') { const [back] = await tx.update(shipments).set({ status }).where(and(eq(shipments.orderId, s.orderId), eq(shipments.isReturn, true))).returning({ id: shipments.id }); parcel = back!.id; }
    else await tx.update(shipments).set({ status, ...(scan.type === 'deliver' && { collectedAmount: scan.collected }) }).where(eq(shipments.id, s.id));
    await tx.insert(shipmentEvents).values({ shipmentId: parcel, status, note: 'reason' in scan ? scan.reason : null, actorId, happenedAt: now });
  });
}
/** MOCK courier: staff enters the scans by hand. */
export async function scanByStaff(db: Database, staffId: string, trackingCode: string, scan: Scan): Promise<MoveResult | { problem: OrderProblem }> {
  await db.transaction(tx => requireStaff(tx, staffId));
  const r = await recordScan(db, trackingCode, scan, staffId);
  if (typeof r === 'string') await db.insert(auditLog).values({ actorId: staffId, action: `courier.${scan.type}`, targetType: 'shipment', targetId: trackingCode, details: scan });
  return r;
}
export const openParcels = (db: Database, staffId: string) => db.transaction(async tx => {
  await requireStaff(tx, staffId);
  return tx.select({ trackingCode: shipments.trackingCode, orderId: orders.id, number: orders.number, status: orders.status, total: orders.total, address: orders.shippingAddress, pickup: shipments.pickupAddress }).from(shipments).innerJoin(orders, eq(orders.id, shipments.orderId))
    .where(and(eq(shipments.isReturn, false), inArray(orders.status, ['READY_TO_SHIP', 'IN_TRANSIT', 'REFUSED', 'RETURNING']))).orderBy(asc(shipments.createdAt)).limit(100);
});
