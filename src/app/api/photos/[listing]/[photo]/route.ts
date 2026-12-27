import { and, eq, ne } from 'drizzle-orm';
import { isUuid } from '@/modules/catalog/domain/listing';
import { photoWidths } from '@/modules/catalog/domain/photo';
import { photoStore } from '@/modules/catalog/infrastructure/photo-store';
import { auth, currentUser } from '@/modules/identity';
import { isStaff } from '@/modules/identity/access';
import { asUser, systemDb } from '@/shared/db/server';
import { listingPhotos, listings } from '@/shared/db/schema';

/** Photos follow their item: a draft or removed item's photos open only for its seller. Staff may also see reported and removed items, never drafts. */
export async function GET(request: Request, { params }: { params: Promise<{ listing: string; photo: string }> }) {
  const { listing, photo } = await params, w = Number(new URL(request.url).searchParams.get('w')), store = photoStore(), gone = new Response(null, { status: 404 });
  if (!store || !isUuid(listing) || !isUuid(photo) || !(photoWidths as readonly number[]).includes(w)) return gone;
  const viewer = await auth().getIdentity();
  let [row] = await asUser(viewer?.id ?? null, tx => tx.select({ path: listingPhotos.path }).from(listingPhotos).where(eq(listingPhotos.id, photo)));
  if (!row && viewer && isStaff((await currentUser()).member)) [row] = await systemDb().select({ path: listingPhotos.path }).from(listingPhotos).innerJoin(listings, eq(listings.id, listingPhotos.listingId)).where(and(eq(listingPhotos.id, photo), ne(listings.status, 'draft')));
  const data = row?.path === `${listing}/${photo}` ? await store.read(row.path, `${w}.webp`) : null;
  // Private and short, so a removed item's photos do not live on in shared caches.
  return data ? new Response(new Uint8Array(data), { headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=300' } }) : gone;
}
