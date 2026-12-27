import { sql } from 'drizzle-orm';
import { check, index, jsonb, pgEnum, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { amount, at, createdAt, id, updatedAt } from './_columns';
import { users } from './identity';
import { orders } from './orders';

export const paymentStatus = pgEnum('payment_status', ['created', 'authorised', 'captured', 'cancelled', 'failed', 'expired', 'partially_refunded', 'refunded', 'collect_on_delivery', 'collected']);
export const payments = pgTable('payments', {
  id: id(),
  orderId: uuid('order_id').notNull().references(() => orders.id),
  provider: text('provider').notNull(), providerPaymentId: text('provider_payment_id'),
  status: paymentStatus('status').notNull(),
  amount: amount('amount').notNull(), currency: text('currency').notNull(),
  refundedAmount: amount('refunded_amount').notNull().default(0),
  authorizationExpiresAt: at('authorization_expires_at'),
  createdAt: createdAt(), updatedAt: updatedAt()
}, t => [index('payments_order_idx').on(t.orderId), uniqueIndex('payments_provider_key').on(t.provider, t.providerPaymentId), check('payments_refund_limit', sql`${t.refundedAmount} between 0 and ${t.amount}`)]);

export const paymentEvents = pgTable('payment_events', {
  id: id(), provider: text('provider').notNull(), eventId: text('event_id').notNull(), type: text('type').notNull(),
  payload: jsonb('payload').notNull(), processedAt: at('processed_at'), createdAt: createdAt()
}, t => [uniqueIndex('payment_events_once').on(t.provider, t.eventId)]);

export const ledgerAccounts = pgTable('ledger_accounts', {
  id: id(), code: text('code').notNull().unique(), ownerId: uuid('owner_id').references(() => users.id), currency: text('currency').notNull().default('ALL'), createdAt: createdAt()
});
export const ledgerTransactions = pgTable('ledger_transactions', {
  id: id(), orderId: uuid('order_id').references(() => orders.id), kind: text('kind').notNull(),
  /** Makes a repeated job harmless. */
  idempotencyKey: text('idempotency_key').notNull().unique(), createdAt: createdAt()
}, t => [index('ledger_transactions_order_idx').on(t.orderId)]);
/** Positive = debit, negative = credit. A deferred trigger checks that each transaction sums to zero. */
export const ledgerEntries = pgTable('ledger_entries', {
  id: id(),
  transactionId: uuid('transaction_id').notNull().references(() => ledgerTransactions.id),
  accountId: uuid('account_id').notNull().references(() => ledgerAccounts.id),
  amount: amount('amount').notNull(), currency: text('currency').notNull(), createdAt: createdAt()
}, t => [index('ledger_entries_tx_idx').on(t.transactionId), index('ledger_entries_account_idx').on(t.accountId, t.createdAt), check('ledger_entries_not_zero', sql`${t.amount} <> 0`)]);

export const payoutStatus = pgEnum('payout_status', ['pending', 'approved', 'sent', 'paid', 'failed']);
export const payouts = pgTable('payouts', {
  id: id(), orderId: uuid('order_id').notNull().unique().references(() => orders.id), sellerId: uuid('seller_id').notNull().references(() => users.id),
  provider: text('provider').notNull(), status: payoutStatus('status').notNull().default('pending'),
  amount: amount('amount').notNull(), currency: text('currency').notNull(),
  approvedBy: uuid('approved_by').references(() => users.id), paidAt: at('paid_at'), createdAt: createdAt()
}, t => [index('payouts_seller_idx').on(t.sellerId), check('payouts_positive', sql`${t.amount} > 0`)]);
