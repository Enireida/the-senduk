import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { amount, at, createdAt, id, updatedAt } from './_columns';
import { listings } from './catalog';
import { users } from './identity';

export const conversations = pgTable('conversations', {
  id: id(),
  listingId: uuid('listing_id').notNull().references(() => listings.id),
  buyerId: uuid('buyer_id').notNull().references(() => users.id),
  sellerId: uuid('seller_id').notNull().references(() => users.id),
  lastMessageAt: at('last_message_at'),
  createdAt: createdAt()
}, t => [uniqueIndex('conversations_key').on(t.listingId, t.buyerId), index('conversations_seller_idx').on(t.sellerId, t.lastMessageAt), index('conversations_buyer_idx').on(t.buyerId, t.lastMessageAt), check('conversations_two_people', sql`${t.buyerId} <> ${t.sellerId}`)]);

export const messageKind = pgEnum('message_kind', ['text', 'photo', 'offer', 'system']);
export const messages = pgTable('messages', {
  id: id(),
  conversationId: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  senderId: uuid('sender_id').references(() => users.id),
  kind: messageKind('kind').notNull(),
  body: text('body').notNull().default(''),
  photoPath: text('photo_path'),
  offerId: uuid('offer_id'),
  flagged: boolean('flagged').notNull().default(false),
  readAt: at('read_at'),
  createdAt: createdAt()
}, t => [index('messages_conversation_idx').on(t.conversationId, t.createdAt)]);

export const offerStatus = pgEnum('offer_status', ['open', 'accepted', 'declined', 'countered', 'expired', 'withdrawn']);
export const offers = pgTable('offers', {
  id: id(),
  listingId: uuid('listing_id').notNull().references(() => listings.id),
  buyerId: uuid('buyer_id').notNull().references(() => users.id),
  byBuyer: boolean('by_buyer').notNull().default(true),
  amount: amount('amount').notNull(), currency: text('currency').notNull().default('ALL'),
  status: offerStatus('status').notNull().default('open'),
  expiresAt: at('expires_at').notNull(), createdAt: createdAt()
}, t => [uniqueIndex('offers_one_open').on(t.listingId, t.buyerId).where(sql`${t.status} = 'open'`), index('offers_due_idx').on(t.expiresAt).where(sql`${t.status} = 'open'`), check('offers_positive', sql`${t.amount} > 0`)]);

/** The items of an offer for several things at once. Empty for an offer on a single item. */
export const offerItems = pgTable('offer_items', {
  offerId: uuid('offer_id').notNull().references(() => offers.id, { onDelete: 'cascade' }), listingId: uuid('listing_id').notNull().references(() => listings.id)
}, t => [primaryKey({ columns: [t.offerId, t.listingId] })]);

export const bundles = pgTable('bundles', {
  id: id(), buyerId: uuid('buyer_id').notNull().references(() => users.id), sellerId: uuid('seller_id').notNull().references(() => users.id), createdAt: createdAt()
}, t => [uniqueIndex('bundles_key').on(t.buyerId, t.sellerId)]);
export const bundleItems = pgTable('bundle_items', {
  bundleId: uuid('bundle_id').notNull().references(() => bundles.id, { onDelete: 'cascade' }), listingId: uuid('listing_id').notNull().references(() => listings.id)
}, t => [primaryKey({ columns: [t.bundleId, t.listingId] })]);

export const orderStatus = pgEnum('order_status', ['DRAFT', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT', 'CONFIRMED', 'EXPIRED', 'READY_TO_SHIP', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUSED', 'LOST', 'RETURNING', 'RETURNED', 'DISPUTED', 'REFUNDED']);
export const paymentMethod = pgEnum('payment_method', ['cod', 'card']);

export const orders = pgTable('orders', {
  id: id(),
  number: text('number').notNull().unique(),
  buyerId: uuid('buyer_id').notNull().references(() => users.id),
  sellerId: uuid('seller_id').notNull().references(() => users.id),
  status: orderStatus('status').notNull().default('DRAFT'),
  /** The accepted offer that set the price, if any. */
  offerId: uuid('offer_id').references(() => offers.id),
  version: integer('version').notNull().default(0),
  paymentMethod: paymentMethod('payment_method').notNull(),
  currency: text('currency').notNull().default('ALL'),
  itemsTotal: amount('items_total').notNull(),
  shippingTotal: amount('shipping_total').notNull(),
  buyerFee: amount('buyer_fee').notNull(),
  sellerCommission: amount('seller_commission').notNull().default(0),
  total: amount('total').notNull(),
  feeRules: jsonb('fee_rules').$type<{ fixed: number; bps: number }>().notNull(),
  shippingAddress: jsonb('shipping_address').$type<Record<string, string>>().notNull(),
  deadlineAt: at('deadline_at'),
  createdAt: createdAt(),
  updatedAt: updatedAt()
}, t => [
  index('orders_buyer_idx').on(t.buyerId, t.createdAt), index('orders_seller_idx').on(t.sellerId, t.createdAt), index('orders_deadline_idx').on(t.status, t.deadlineAt),
  check('orders_two_people', sql`${t.buyerId} <> ${t.sellerId}`),
  check('orders_total_adds_up', sql`${t.total} = ${t.itemsTotal} + ${t.shippingTotal} + ${t.buyerFee}`),
  check('orders_not_negative', sql`${t.itemsTotal} > 0 and ${t.shippingTotal} >= 0 and ${t.buyerFee} >= 0 and ${t.sellerCommission} >= 0`)
]);

export const orderItems = pgTable('order_items', {
  id: id(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  listingId: uuid('listing_id').notNull().references(() => listings.id),
  title: text('title').notNull(),
  price: amount('price').notNull(),
  /** False once the order can no longer end in a sale, so the item may be sold again. */
  active: boolean('active').notNull().default(true)
}, t => [index('order_items_order_idx').on(t.orderId), uniqueIndex('order_items_no_double_sale').on(t.listingId).where(sql`${t.active}`)]);

export const orderEvents = pgTable('order_events', {
  id: id(),
  orderId: uuid('order_id').notNull().references(() => orders.id),
  fromStatus: orderStatus('from_status'),
  toStatus: orderStatus('to_status').notNull(),
  actorType: text('actor_type').notNull(),
  actorId: uuid('actor_id'),
  reason: text('reason'),
  createdAt: createdAt()
}, t => [index('order_events_order_idx').on(t.orderId, t.createdAt)]);
