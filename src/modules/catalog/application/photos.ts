import { randomUUID } from 'node:crypto';
import { asc, eq } from 'drizzle-orm';
import { asUser, type Database, type Tx } from '@/shared/db/client';
import { listingPhotos } from '@/shared/db/schema';
import { MAX_PHOTOS, needsDefectPhoto } from '../domain/listing';
import { lockOwn } from './manage-listing';
import type { PhotoProblem, PhotoProcessor, PhotoStore } from './ports';

export type Photo = { id: string; path: string; width: number; height: number; showsDefect: boolean };
export const photosOf = (tx: Tx, listingId: string): Promise<Photo[]> =>
  tx.select({ id: listingPhotos.id, path: listingPhotos.path, width: listingPhotos.width, height: listingPhotos.height, showsDefect: listingPhotos.showsDefect }).from(listingPhotos).where(eq(listingPhotos.listingId, listingId)).orderBy(asc(listingPhotos.position));

export type AddPhotoResult = { photos: Photo[] } | PhotoProblem | 'photo_limit' | 'not_found';
export async function addPhoto(d: { db: Database; store: PhotoStore; process: PhotoProcessor }, who: { userId: string; listingId: string }, bytes: Buffer): Promise<AddPhotoResult> {
  const room = async (tx: Tx) => { if (!(await lockOwn(tx, who.userId, who.listingId))) return 'not_found' as const; const photos = await photosOf(tx, who.listingId); return photos.length >= MAX_PHOTOS ? ('photo_limit' as const) : photos; };
  const before = await asUser(d.db, who.userId, room); // cheap refusal before the expensive work
  if (typeof before === 'string') return before;
  const done = await d.process(bytes);
  if (typeof done === 'string') return done;
  const id = randomUUID(), path = `${who.listingId}/${id}`;
  await d.store.put(path, done.files);
  try {
    const result = await asUser(d.db, who.userId, async tx => {
      const photos = await room(tx);
      if (typeof photos === 'string') return photos;
      await tx.insert(listingPhotos).values({ id, listingId: who.listingId, path, width: done.width, height: done.height, position: photos.length, processedAt: new Date() });
      return { photos: await photosOf(tx, who.listingId) };
    });
    if (typeof result === 'string') await d.store.remove(path);
    return result;
  } catch (e) { await d.store.remove(path); throw e; }
}

export type PhotoChange = 'first' | 'defect' | 'remove';
/** A public item keeps at least one photo, and a defect photo where its condition asks for one. */
export async function changePhoto(d: { db: Database; store: PhotoStore }, who: { userId: string; listingId: string; photoId: string }, change: PhotoChange): Promise<{ photos: Photo[] } | 'not_found' | 'photo_needed' | 'defect_needed'> {
  const r = await asUser(d.db, who.userId, async tx => {
    const listing = await lockOwn(tx, who.userId, who.listingId), photos = listing ? await photosOf(tx, who.listingId) : [], target = photos.find(p => p.id === who.photoId);
    if (!listing || !target) return 'not_found' as const;
    const others = photos.filter(p => p !== target), next = change === 'remove' ? others : change === 'first' ? [target, ...others] : photos.map(p => (p === target ? { ...p, showsDefect: !p.showsDefect } : p));
    if (listing.status === 'active') {
      if (!next.length) return 'photo_needed' as const;
      if (needsDefectPhoto(listing.condition) && !next.some(p => p.showsDefect)) return 'defect_needed' as const;
    }
    if (change === 'remove') await tx.delete(listingPhotos).where(eq(listingPhotos.id, target.id));
    for (const [position, p] of next.entries()) await tx.update(listingPhotos).set({ position, showsDefect: p.showsDefect }).where(eq(listingPhotos.id, p.id));
    return { photos: next, removed: change === 'remove' ? target.path : null };
  });
  if (typeof r === 'string') return r;
  if (r.removed) await d.store.remove(r.removed);
  return { photos: r.photos };
}
