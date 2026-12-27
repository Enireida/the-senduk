import { sql } from 'drizzle-orm';
import { type AnyPgColumn, boolean, check, customType, index, integer, jsonb, pgEnum, pgTable, primaryKey, smallint, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { amount, at, createdAt, id, updatedAt } from './_columns';
import { users } from './identity';

const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' });

export const listingStatus = pgEnum('listing_status', ['draft', 'active', 'reserved', 'sold', 'hidden', 'removed']);
/** Best to worst. Anything after `very_good` needs a defect photo. */
export const listingCondition = pgEnum('listing_condition', ['new_with_tags', 'new_without_tags', 'very_good', 'good', 'worn']);
/** Who it is made for. `unisex` shows up under both. */
export const wearer = pgEnum('wearer', ['women', 'men', 'unisex']);
export const parcelSize = pgEnum('parcel_size', ['small', 'medium', 'large']);

export const categories = pgTable('categories', {
  id: id(),
  parentId: uuid('parent_id').references((): AnyPgColumn => categories.id),
  slug: text('slug').notNull().unique(),
  nameSq: text('name_sq').notNull(),
  nameEn: text('name_en').notNull(),
  position: smallint('position').notNull().default(0),
  /** Which `sizes.system` fits this category. */
  sizeSystem: text('size_system'),
  /** Set when everything in the category is for the same people, so sellers are not asked. */
  wearer: wearer('wearer'),
  active: boolean('active').notNull().default(true)
}, t => [index('categories_parent_idx').on(t.parentId, t.position)]);

export const categoryAttributes = pgTable('category_attributes', {
  id: id(),
  categoryId: uuid('category_id').notNull().references(() => categories.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  labelSq: text('label_sq').notNull(),
  labelEn: text('label_en').notNull(),
  unit: text('unit'),
  required: boolean('required').notNull().default(false)
}, t => [uniqueIndex('category_attributes_key').on(t.categoryId, t.key)]);

export const brands = pgTable('brands', { id: id(), slug: text('slug').notNull().unique(), name: text('name').notNull(), approved: boolean('approved').notNull().default(false) });

export const sizes = pgTable('sizes', {
  id: id(), system: text('system').notNull(), label: text('label').notNull(), position: smallint('position').notNull()
}, t => [uniqueIndex('sizes_key').on(t.system, t.label)]);

export const listings = pgTable('listings', {
  id: id(),
  sellerId: uuid('seller_id').notNull().references(() => users.id),
  status: listingStatus('status').notNull().default('draft'),
  title: text('title').notNull().default(''),
  description: text('description').notNull().default(''),
  categoryId: uuid('category_id').references(() => categories.id),
  brandId: uuid('brand_id').references(() => brands.id),
  sizeId: uuid('size_id').references(() => sizes.id),
  condition: listingCondition('condition'),
  wearer: wearer('wearer'),
  colours: text('colours').array().notNull().default(sql`'{}'::text[]`),
  material: text('material'),
  measurements: jsonb('measurements').$type<Record<string, number>>().notNull().default({}),
  price: amount('price'),
  currency: text('currency').notNull().default('ALL'),
  parcelSize: parcelSize('parcel_size'),
  city: text('city'),
  /** Both filled by a database trigger, never by the app (drizzle/0006_search_rules.sql). */
  searchText: text('search_text').notNull().default(''),
  searchVector: tsvector('search_vector').notNull().default(''),
  publishedAt: at('published_at'),
  reservedUntil: at('reserved_until'),
  createdAt: createdAt(),
  updatedAt: updatedAt()
}, t => [
  index('listings_feed_idx').on(t.status, t.publishedAt.desc(), t.id),
  index('listings_seller_idx').on(t.sellerId, t.status),
  index('listings_search_idx').using('gin', t.searchVector),
  index('listings_category_idx').on(t.categoryId, t.status),
  check('listings_price_positive', sql`${t.price} is null or ${t.price} > 0`),
  check('listings_complete_when_public', sql`${t.status} in ('draft','hidden','removed') or (${t.title} <> '' and ${t.categoryId} is not null and ${t.condition} is not null and ${t.price} is not null and ${t.parcelSize} is not null and ${t.city} is not null and ${t.publishedAt} is not null)`)
]);

/** Words that mean the same when searching. One row per word; words in the same group find each other. */
export const searchSynonyms = pgTable('search_synonyms', { word: text('word').primaryKey(), group: text('group').notNull() });

export const listingPhotos = pgTable('listing_photos', {
  id: id(),
  listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'cascade' }),
  path: text('path').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  position: smallint('position').notNull(),
  showsDefect: boolean('shows_defect').notNull().default(false),
  processedAt: at('processed_at')
}, t => [uniqueIndex('listing_photos_position').on(t.listingId, t.position), check('listing_photos_max', sql`${t.position} between 0 and 11`)]);

export const favourites = pgTable('favourites', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'cascade' }),
  priceWhenSaved: amount('price_when_saved').notNull(),
  createdAt: createdAt()
}, t => [primaryKey({ columns: [t.userId, t.listingId] }), index('favourites_listing_idx').on(t.listingId)]);

export const savedSearches = pgTable('saved_searches', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(), query: text('query').notNull(), alerts: boolean('alerts').notNull().default(true),
  lastNotifiedAt: at('last_notified_at'), createdAt: createdAt()
}, t => [index('saved_searches_user_idx').on(t.userId)]);
