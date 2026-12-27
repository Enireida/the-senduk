import { sql } from 'drizzle-orm';
import { boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { at, createdAt, id, updatedAt } from './_columns';
import { users } from './identity';

export const notifications = pgTable('notifications', { id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }), type: text('type').notNull(), data: jsonb('data').$type<Record<string, string>>().notNull().default({}), readAt: at('read_at'), createdAt: createdAt() }, t => [index('notifications_user_idx').on(t.userId, t.createdAt)]);
export const notificationPreferences = pgTable('notification_preferences', { userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }), type: text('type').notNull(), channel: text('channel').notNull(), enabled: boolean('enabled').notNull() }, t => [primaryKey({ columns: [t.userId, t.type, t.channel] })]);
export const featureFlags = pgTable('feature_flags', { key: text('key').primaryKey(), enabled: boolean('enabled').notNull().default(false), note: text('note').notNull().default(''), updatedAt: updatedAt() });
export const settings = pgTable('settings', { key: text('key').primaryKey(), value: jsonb('value').notNull(), updatedAt: updatedAt() });
export const auditLog = pgTable('audit_log', { id: id(), actorId: uuid('actor_id'), action: text('action').notNull(), targetType: text('target_type').notNull(), targetId: text('target_id').notNull(), details: jsonb('details').notNull().default({}), createdAt: createdAt() }, t => [index('audit_log_target_idx').on(t.targetType, t.targetId, t.createdAt)]);
export const outboxStatus = pgEnum('outbox_status', ['pending', 'done', 'dead']);
export const outbox = pgTable('outbox', { id: id(), topic: text('topic').notNull(), payload: jsonb('payload').notNull(), status: outboxStatus('status').notNull().default('pending'), attempts: integer('attempts').notNull().default(0), runAt: at('run_at').notNull().defaultNow(), lastError: text('last_error'), createdAt: createdAt() }, t => [index('outbox_ready_idx').on(t.runAt).where(sql`${t.status} = 'pending'`)]);
export const rateLimits = pgTable('rate_limits', { key: text('key').notNull(), windowStart: at('window_start').notNull(), count: integer('count').notNull() }, t => [primaryKey({ columns: [t.key, t.windowStart] })]);
