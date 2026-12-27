import { and, desc, eq, inArray } from 'drizzle-orm';
import { asUser, type Database } from '@/shared/db/client';
import { listingPhotos, listings, sizes } from '@/shared/db/schema';

export type ListingCardData = { id: string; title: string; price: number; city: string; size: string | null; status: string; photo: { path: string; width: number; height: number } | null };
export const latestListings = (db: Database, viewerId: string | null, limit: number): Promise<ListingCardData[]> => asUser(db, viewerId, async tx => {
  const rows = await tx.select({ id: listings.id, title: listings.title, price: listings.price, city: listings.city, status: listings.status, size: sizes.label, path: listingPhotos.path, width: listingPhotos.width, height: listingPhotos.height })
    .from(listings).leftJoin(sizes, eq(sizes.id, listings.sizeId)).leftJoin(listingPhotos, and(eq(listingPhotos.listingId, listings.id), eq(listingPhotos.position, 0)))
    .where(inArray(listings.status, ['active', 'reserved'])).orderBy(desc(listings.publishedAt), desc(listings.id)).limit(limit);
  return rows.map(({ path, width, height, price, city, ...r }) => ({ ...r, price: price!, city: city!, photo: path ? { path, width: width!, height: height! } : null }));
});
