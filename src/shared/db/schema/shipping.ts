import { boolean, date, index, integer, jsonb, pgEnum, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { amount, at, createdAt, id, updatedAt } from './_columns';
import { parcelSize } from './catalog';
import { users } from './identity';
import { orders } from './orders';

export const shipmentStatus = pgEnum('shipment_status', ['created', 'pickup_scheduled', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'refused', 'failed_attempt', 'returning', 'returned', 'lost']);
export const shippingMethod = pgEnum('shipping_method', ['door_to_door', 'pickup_point']);

export const shippingZones = pgTable('shipping_zones', { id: id(), code: text('code').notNull().unique(), nameSq: text('name_sq').notNull(), nameEn: text('name_en').notNull(), cities: text('cities').array().notNull() });
export const shippingRates = pgTable('shipping_rates', {
  id: id(), provider: text('provider').notNull(), zoneId: uuid('zone_id').notNull().references(() => shippingZones.id),
  method: shippingMethod('method').notNull(), parcelSize: parcelSize('parcel_size').notNull(), price: amount('price').notNull(), currency: text('currency').notNull().default('ALL'),
  minDays: integer('min_days').notNull(), maxDays: integer('max_days').notNull(), active: boolean('active').notNull().default(true)
}, t => [uniqueIndex('shipping_rates_key').on(t.provider, t.zoneId, t.method, t.parcelSize)]);

export const shipments = pgTable('shipments', {
  id: id(), orderId: uuid('order_id').notNull().references(() => orders.id), provider: text('provider').notNull(), trackingCode: text('tracking_code').notNull().unique(),
  isReturn: boolean('is_return').notNull().default(false), status: shipmentStatus('status').notNull().default('created'), method: shippingMethod('method').notNull(),
  courierId: uuid('courier_id').references(() => users.id), codAmount: amount('cod_amount').notNull().default(0), collectedAmount: amount('collected_amount'),
  /** Where the courier collects it. Only staff and the courier read this. */
  pickupAddress: jsonb('pickup_address').$type<Record<string, string>>(),
  createdAt: createdAt(), updatedAt: updatedAt()
}, t => [index('shipments_courier_idx').on(t.courierId, t.status), uniqueIndex('shipments_order_direction').on(t.orderId, t.isReturn)]);
export const shipmentEvents = pgTable('shipment_events', {
  id: id(), shipmentId: uuid('shipment_id').notNull().references(() => shipments.id, { onDelete: 'cascade' }), status: shipmentStatus('status').notNull(), note: text('note'),
  actorId: uuid('actor_id').references(() => users.id), happenedAt: at('happened_at').notNull(), createdAt: createdAt()
}, t => [index('shipment_events_idx').on(t.shipmentId, t.happenedAt)]);

export const courierSettlements = pgTable('courier_settlements', { id: id(), provider: text('provider').notNull(), fileHash: text('file_hash').notNull().unique(), periodEnd: date('period_end').notNull(), importedBy: uuid('imported_by').references(() => users.id), createdAt: createdAt() });
export const settlementRowStatus = pgEnum('settlement_row_status', ['matched', 'mismatched', 'unknown', 'resolved']);
export const settlementRows = pgTable('settlement_rows', {
  id: id(), settlementId: uuid('settlement_id').notNull().references(() => courierSettlements.id), trackingCode: text('tracking_code').notNull(), orderId: uuid('order_id').references(() => orders.id),
  collected: amount('collected').notNull(), paidToSeller: amount('paid_to_seller').notNull(), paidToPlatform: amount('paid_to_platform').notNull(), status: settlementRowStatus('status').notNull(), note: text('note')
}, t => [uniqueIndex('settlement_rows_key').on(t.settlementId, t.trackingCode)]);
