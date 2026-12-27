import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { asUser, type Database, type Tx } from '@/shared/db/client';
import { brands, categories, categoryAttributes, listingPhotos, listings, settings, sizes } from '@/shared/db/schema';
import { type Colour, type ListingErrors, type ListingInput, publishErrors } from '../domain/listing';

export type Row = typeof listings.$inferSelect;
const editable = ['draft', 'active', 'hidden'] as const;
/** Locks the row, so two tabs or devices cannot break a rule together. Row-level security hides other people's items. */
export async function lockOwn(tx: Tx, userId: string, id: string): Promise<Row | undefined> {
  const [row] = await tx.select().from(listings).where(and(eq(listings.id, id), eq(listings.sellerId, userId), inArray(listings.status, [...editable]))).for('update');
  return row;
}
export async function minPrice(db: Database | Tx): Promise<number> {
  const [s] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, 'min_item_price'));
  if (typeof s?.value !== 'number') throw new Error('Setting min_item_price is missing');
  return s.value;
}
export async function checkComplete(tx: Tx, l: Row, minimum: number, phoneVerified: boolean): Promise<ListingErrors> {
  const photos = await tx.select({ showsDefect: listingPhotos.showsDefect }).from(listingPhotos).where(eq(listingPhotos.listingId, l.id));
  const [category] = l.categoryId ? await tx.select({ system: categories.sizeSystem }).from(categories).where(eq(categories.id, l.categoryId)) : [];
  const required = l.categoryId ? await tx.select({ key: categoryAttributes.key }).from(categoryAttributes).where(and(eq(categoryAttributes.categoryId, l.categoryId), eq(categoryAttributes.required, true))) : [];
  const [brand] = l.brandId ? await tx.select({ name: brands.name }).from(brands).where(eq(brands.id, l.brandId)) : [];
  return publishErrors({ ...l, colours: l.colours as Colour[], brand: brand?.name }, { photos, required: required.map(r => r.key), needsSize: !!category?.system, minPrice: minimum, phoneVerified });
}
export class Rejected extends Error { constructor(readonly errors: ListingErrors) { super('rejected'); } }

/** Reuses an untouched draft instead of piling up empty ones. */
export const startListing = (db: Database, userId: string, city: string): Promise<string> => asUser(db, userId, async tx => {
  const [empty] = await tx.select({ id: listings.id }).from(listings).where(and(eq(listings.sellerId, userId), eq(listings.status, 'draft'), eq(listings.title, ''), eq(listings.description, ''), sql`${listings.categoryId} is null`, sql`not exists (select 1 from listing_photos p where p.listing_id = ${listings.id})`)).limit(1);
  if (empty) return empty.id;
  const [made] = await tx.insert(listings).values({ sellerId: userId, city }).returning({ id: listings.id });
  return made!.id;
});

async function brandId(db: Database, name: string): Promise<string | null> {
  const slug = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!slug) return null;
  await db.insert(brands).values({ slug, name }).onConflictDoNothing();
  const [b] = await db.select({ id: brands.id }).from(brands).where(eq(brands.slug, slug));
  return b!.id;
}
export type SaveResult = 'saved' | 'not_found' | { errors: ListingErrors };
/** Drafts and hidden items may be incomplete. A public item must stay complete, or nothing is saved. */
export async function saveListing(db: Database, userId: string, id: string, { brand, ...input }: ListingInput): Promise<SaveResult> {
  const minimum = await minPrice(db);
  const [owned] = await asUser(db, userId, tx => tx.select({ id: listings.id }).from(listings).where(and(eq(listings.id, id), eq(listings.sellerId, userId), inArray(listings.status, [...editable]))));
  if (!owned) return 'not_found';
  const brandRef = await brandId(db, brand);
  try {
    return await asUser(db, userId, async tx => {
      if (!(await lockOwn(tx, userId, id))) return 'not_found';
      const [category] = input.categoryId ? await tx.select().from(categories).where(eq(categories.id, input.categoryId)) : [];
      const [size] = category?.sizeSystem && input.sizeId ? await tx.select().from(sizes).where(and(eq(sizes.id, input.sizeId), eq(sizes.system, category.sizeSystem))) : [];
      const keys = category ? (await tx.select({ key: categoryAttributes.key }).from(categoryAttributes).where(eq(categoryAttributes.categoryId, category.id))).map(a => a.key) : [];
      await tx.update(listings).set({ ...input, material: input.material || null, brandId: brandRef, categoryId: category?.id ?? null, sizeId: size?.id ?? null, wearer: category?.wearer ?? input.wearer, measurements: Object.fromEntries(Object.entries(input.measurements).filter(([k]) => keys.includes(k))) }).where(eq(listings.id, id));
      const row = (await lockOwn(tx, userId, id))!;
      if (row.status === 'active') { const errors = await checkComplete(tx, row, minimum, true); if (Object.keys(errors).length) throw new Rejected(errors); }
      return 'saved';
    });
  } catch (e) { if (e instanceof Rejected) return { errors: e.errors }; throw e; }
}

// Status changes run as system code, because members have no right to the status column. Ownership is checked in lockOwn.
export const publishListing = (db: Database, userId: string, id: string, phoneVerified: boolean): Promise<'published' | 'not_found' | { errors: ListingErrors }> => db.transaction(async tx => {
  const row = await lockOwn(tx, userId, id);
  if (!row) return 'not_found';
  if (row.status === 'active') return 'published';
  const errors = await checkComplete(tx, row, await minPrice(tx), phoneVerified);
  if (Object.keys(errors).length) return { errors };
  // The first date stays: hiding and showing again must not push an item to the top.
  await tx.update(listings).set({ status: 'active', publishedAt: row.publishedAt ?? new Date() }).where(eq(listings.id, id));
  return 'published';
});
export const hideListing = (db: Database, userId: string, id: string): Promise<boolean> => db.transaction(async tx => {
  const row = await lockOwn(tx, userId, id);
  if (row?.status !== 'active') return false;
  await tx.update(listings).set({ status: 'hidden' }).where(eq(listings.id, id));
  return true;
});
/** Returns the photo folders to delete from storage, or null when there is no such draft. */
export const deleteDraft = (db: Database, userId: string, id: string): Promise<string[] | null> => db.transaction(async tx => {
  const row = await lockOwn(tx, userId, id);
  if (row?.status !== 'draft') return null;
  const photos = await tx.select({ path: listingPhotos.path }).from(listingPhotos).where(eq(listingPhotos.listingId, id)).orderBy(asc(listingPhotos.position));
  await tx.delete(listings).where(eq(listings.id, id));
  return photos.map(p => p.path);
});
