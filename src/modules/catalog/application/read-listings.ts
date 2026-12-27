import { and, desc, eq, inArray, type SQL } from 'drizzle-orm';
import { asUser, type Database, type Tx } from '@/shared/db/client';
import { brands, categories, categoryAttributes, listingPhotos, listings, profiles, sizes } from '@/shared/db/schema';
import { byMeasureOrder, type Wearer } from '../domain/listing';
import { photosOf } from './photos';

export type ListingCardData = { id: string; title: string; price: number | null; city: string | null; size: string | null; status: (typeof listings.$inferSelect)['status']; photo: { path: string; width: number; height: number } | null };
/** Every list of items goes through here, so all cards carry the same data. */
export async function cards(tx: Tx, where: SQL | undefined, limit: number, newest: SQL = desc(listings.publishedAt)): Promise<ListingCardData[]> {
  const rows = await tx.select({ id: listings.id, title: listings.title, price: listings.price, city: listings.city, status: listings.status, size: sizes.label, path: listingPhotos.path, width: listingPhotos.width, height: listingPhotos.height })
    .from(listings).leftJoin(sizes, eq(sizes.id, listings.sizeId)).leftJoin(listingPhotos, and(eq(listingPhotos.listingId, listings.id), eq(listingPhotos.position, 0)))
    .where(where).orderBy(newest, desc(listings.id)).limit(limit);
  return rows.map(({ path, width, height, ...r }) => ({ ...r, photo: path ? { path, width: width!, height: height! } : null }));
}
export const latestListings = (db: Database, viewerId: string | null, limit: number) => asUser(db, viewerId, tx => cards(tx, inArray(listings.status, ['active', 'reserved']), limit));
export const myListings = (db: Database, userId: string) => asUser(db, userId, tx => cards(tx, eq(listings.sellerId, userId), 200, desc(listings.updatedAt)));

export const getProfile = (db: Database, viewerId: string | null, username: string) => asUser(db, viewerId, async tx => {
  const [p] = await tx.select().from(profiles).where(eq(profiles.username, username.toLowerCase()));
  return p ? { id: p.userId, username: p.username, city: p.city, bio: p.bio, since: p.createdAt, items: await cards(tx, and(eq(listings.sellerId, p.userId), inArray(listings.status, ['active', 'reserved', 'sold'])), 60) } : null;
});

/** Row-level security decides who may see it: everyone when public, only the seller otherwise. */
export const getListing = (db: Database, viewerId: string | null, id: string) => asUser(db, viewerId, async tx => {
  const [r] = await tx.select({ l: listings, seller: { username: profiles.username, city: profiles.city, since: profiles.createdAt }, category: categories, size: sizes.label, brand: brands.name })
    .from(listings).innerJoin(profiles, eq(profiles.userId, listings.sellerId)).leftJoin(categories, eq(categories.id, listings.categoryId)).leftJoin(sizes, eq(sizes.id, listings.sizeId)).leftJoin(brands, eq(brands.id, listings.brandId)).where(eq(listings.id, id));
  if (!r) return null;
  const attributes = r.l.categoryId ? await tx.select().from(categoryAttributes).where(eq(categoryAttributes.categoryId, r.l.categoryId)) : [];
  return { ...r, attributes: attributes.sort(byMeasureOrder), photos: await photosOf(tx, id), own: r.l.sellerId === viewerId };
});
export type ListingDetails = NonNullable<Awaited<ReturnType<typeof getListing>>>;

export type FormOptions = { categories: { id: string; slug: string; name: string; system: string | null; /** Fixed for the whole category, so nobody has to choose. */ wearer: Wearer | null; fields: { key: string; label: string; required: boolean }[] }[]; sizes: { id: string; system: string; label: string }[] };
/** Names for menus and the home page, in their fixed order. */
export const categoryLinks = (db: Database, locale: 'sq' | 'en') => asUser(db, null, async tx => (await tx.select().from(categories).orderBy(categories.position)).map(c => ({ slug: c.slug, name: locale === 'sq' ? c.nameSq : c.nameEn })));
export const formOptions = (db: Database, locale: 'sq' | 'en'): Promise<FormOptions> => asUser(db, null, async tx => {
  const cats = await tx.select().from(categories).orderBy(categories.position), attrs = await tx.select().from(categoryAttributes);
  return {
    categories: cats.map(c => ({ id: c.id, slug: c.slug, name: locale === 'sq' ? c.nameSq : c.nameEn, system: c.sizeSystem, wearer: c.wearer, fields: attrs.filter(a => a.categoryId === c.id).map(a => ({ key: a.key, label: locale === 'sq' ? a.labelSq : a.labelEn, required: a.required })).sort(byMeasureOrder) })),
    sizes: (await tx.select().from(sizes).orderBy(sizes.system, sizes.position)).map(s => ({ id: s.id, system: s.system, label: s.label }))
  };
});
