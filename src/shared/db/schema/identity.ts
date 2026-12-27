import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgEnum, pgTable, primaryKey, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { at, createdAt, id, updatedAt } from './_columns';

export const userRole = pgEnum('user_role', ['member', 'shop', 'support', 'finance', 'admin', 'courier']);
export const sellerType = pgEnum('seller_type', ['individual', 'business']);
export const localeEnum = pgEnum('locale', ['sq', 'en']);

/** Private account data. `id` equals the identity provider's user ID. Never joined into public pages. */
export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull(),
  phone: text('phone'),
  phoneVerifiedAt: at('phone_verified_at'),
  adultConfirmedAt: at('adult_confirmed_at'),
  role: userRole('role').notNull().default('member'),
  suspendedAt: at('suspended_at'),
  deletedAt: at('deleted_at'),
  createdAt: createdAt(),
  updatedAt: updatedAt()
}, t => [
  uniqueIndex('users_email_key').on(sql`lower(${t.email})`),
  uniqueIndex('users_verified_phone_key').on(t.phone).where(sql`${t.phoneVerifiedAt} is not null`),
  check('users_phone_format', sql`${t.phone} is null or ${t.phone} ~ '^\\+3556[6-9][0-9]{7}$'`)
]);

/** Public data only. */
export const profiles = pgTable('profiles', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  username: text('username').notNull(),
  city: text('city').notNull(),
  bio: text('bio').notNull().default(''),
  avatarPath: text('avatar_path'),
  sellerType: sellerType('seller_type').notNull().default('individual'),
  holidayMode: boolean('holiday_mode').notNull().default(false),
  locale: localeEnum('locale').notNull().default('sq'),
  createdAt: createdAt(),
  updatedAt: updatedAt()
}, t => [
  uniqueIndex('profiles_username_key').on(sql`lower(${t.username})`),
  check('profiles_username_format', sql`${t.username} ~ '^[a-z0-9][a-z0-9_.]{2,23}$'`),
  check('profiles_bio_length', sql`char_length(${t.bio}) <= 400`)
]);

export const addresses = pgTable('addresses', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  municipality: text('municipality').notNull(),
  locality: text('locality').notNull(),
  street: text('street').notNull().default(''),
  landmark: text('landmark').notNull().default(''),
  /** Micro-degrees, so the pin needs no floats either. */
  latE6: integer('lat_e6'),
  lngE6: integer('lng_e6'),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: createdAt()
}, t => [
  index('addresses_user_idx').on(t.userId),
  uniqueIndex('addresses_one_default').on(t.userId).where(sql`${t.isDefault}`),
  check('addresses_findable', sql`${t.street} <> '' or ${t.landmark} <> ''`)
]);

export const verificationKind = pgEnum('verification_kind', ['phone', 'order', 'identity']);
export const verifications = pgTable('verifications', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: verificationKind('kind').notNull(),
  target: text('target').notNull(),
  codeHash: text('code_hash').notNull(),
  attempts: integer('attempts').notNull().default(0),
  expiresAt: at('expires_at').notNull(),
  usedAt: at('used_at'),
  createdAt: createdAt()
}, t => [index('verifications_lookup').on(t.userId, t.kind, t.createdAt)]);

export const follows = pgTable('follows', {
  followerId: uuid('follower_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  followedId: uuid('followed_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt()
}, t => [primaryKey({ columns: [t.followerId, t.followedId] }), index('follows_followed_idx').on(t.followedId), check('follows_not_self', sql`${t.followerId} <> ${t.followedId}`)]);

export const blocks = pgTable('blocks', {
  blockerId: uuid('blocker_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  blockedId: uuid('blocked_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt()
}, t => [primaryKey({ columns: [t.blockerId, t.blockedId] }), index('blocks_blocked_idx').on(t.blockedId), check('blocks_not_self', sql`${t.blockerId} <> ${t.blockedId}`)]);

export const consents = pgTable('consents', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  document: text('document').notNull(),
  version: text('version').notNull(),
  granted: boolean('granted').notNull(),
  createdAt: createdAt()
}, t => [index('consents_user_idx').on(t.userId, t.document)]);
