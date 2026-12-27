import { sql } from 'drizzle-orm';
import { check, index, pgEnum, pgTable, smallint, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { amount, at, createdAt, id } from './_columns';
import { listings } from './catalog';
import { users } from './identity';
import { orders } from './orders';

export const disputeReason = pgEnum('dispute_reason', ['not_received', 'damaged', 'not_as_described', 'counterfeit']);
export const disputeStatus = pgEnum('dispute_status', ['open', 'waiting_seller', 'in_review', 'resolved_buyer', 'resolved_seller']);
export const disputes = pgTable('disputes', {
  id: id(), orderId: uuid('order_id').notNull().unique().references(() => orders.id), openedBy: uuid('opened_by').notNull().references(() => users.id),
  reason: disputeReason('reason').notNull(), description: text('description').notNull(), status: disputeStatus('status').notNull().default('open'),
  sellerDeadlineAt: at('seller_deadline_at').notNull(), decidedBy: uuid('decided_by').references(() => users.id), decision: text('decision'), refundAmount: amount('refund_amount'), createdAt: createdAt()
}, t => [index('disputes_status_idx').on(t.status, t.createdAt)]);
export const disputeEvidence = pgTable('dispute_evidence', { id: id(), disputeId: uuid('dispute_id').notNull().references(() => disputes.id, { onDelete: 'cascade' }), userId: uuid('user_id').notNull().references(() => users.id), photoPath: text('photo_path'), note: text('note').notNull().default(''), createdAt: createdAt() });

export const reviews = pgTable('reviews', {
  id: id(), orderId: uuid('order_id').notNull().references(() => orders.id), authorId: uuid('author_id').notNull().references(() => users.id), subjectId: uuid('subject_id').notNull().references(() => users.id),
  stars: smallint('stars').notNull(), body: text('body').notNull().default(''), publishedAt: at('published_at'), createdAt: createdAt()
}, t => [uniqueIndex('reviews_one_per_side').on(t.orderId, t.authorId), index('reviews_subject_idx').on(t.subjectId, t.publishedAt), check('reviews_stars', sql`${t.stars} between 1 and 5`), check('reviews_not_self', sql`${t.authorId} <> ${t.subjectId}`)]);

export const reports = pgTable('reports', {
  id: id(), reporterId: uuid('reporter_id').notNull().references(() => users.id), listingId: uuid('listing_id').references(() => listings.id), userId: uuid('user_id').references(() => users.id),
  reason: text('reason').notNull(), details: text('details').notNull().default(''), handledAt: at('handled_at'), createdAt: createdAt()
}, t => [uniqueIndex('reports_one_open').on(t.reporterId, t.listingId).where(sql`${t.handledAt} is null`), index('reports_open_idx').on(t.createdAt).where(sql`${t.handledAt} is null`), check('reports_has_target', sql`num_nonnulls(${t.listingId}, ${t.userId}) = 1`)]);
export const moderationActions = pgTable('moderation_actions', {
  id: id(), actorId: uuid('actor_id').notNull().references(() => users.id), reportId: uuid('report_id').references(() => reports.id), listingId: uuid('listing_id').references(() => listings.id), userId: uuid('user_id').references(() => users.id),
  action: text('action').notNull(), reason: text('reason').notNull(), appeal: text('appeal'), appealDecidedAt: at('appeal_decided_at'), createdAt: createdAt()
});
