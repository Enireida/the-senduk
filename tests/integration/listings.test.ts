import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteDraft, hideListing, publishListing, saveListing, startListing } from '@/modules/catalog/application/manage-listing';
import { addPhoto, changePhoto } from '@/modules/catalog/application/photos';
import type { PhotoFile, PhotoStore } from '@/modules/catalog/application/ports';
import type { ListingInput } from '@/modules/catalog/domain/listing';
import { processPhoto } from '@/modules/catalog/infrastructure/photo-processing';
import { decide, moderationQueue, removalReason, reportListing } from '@/modules/moderation/application/moderation';
import { asUser } from '@/shared/db/client';
import { auditLog, categories, listingPhotos, listings, moderationActions, reports, sizes, users } from '@/shared/db/schema';
import { codeOf, makeListing, makeUser, open } from './helpers';

const { db, close } = open();
const files = new Map<string, PhotoFile[]>();
const store: PhotoStore = { put: async (f, x) => void files.set(f, x), read: async () => null, remove: async f => void files.delete(f) };
const deps = { db, store, process: processPhoto };
let a: string, b: string, staff: string, jpeg: Buffer, input: ListingInput;
const status = async (id: string) => (await db.select().from(listings).where(eq(listings.id, id)))[0]?.status;
beforeAll(async () => {
  [a, b, staff] = [await makeUser(db), await makeUser(db), await makeUser(db)];
  await db.update(users).set({ role: 'support' }).where(eq(users.id, staff));
  jpeg = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#a3123f' } }).jpeg().withExif({ IFD0: { Make: 'SecretCam' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 19/1 30/1' } }).withMetadata({ orientation: 6 }).toBuffer();
  const [gowns] = await db.select().from(categories).where(eq(categories.slug, 'gowns')), [m] = await db.select().from(sizes).where(and(eq(sizes.system, 'letter'), eq(sizes.label, 'M')));
  input = { title: 'Fustan i gjatë', description: 'I veshur një herë, në dasmë.', brand: 'Atelie Prova', material: 'Saten', categoryId: gowns!.id, sizeId: m!.id, condition: 'very_good', wearer: 'men', colours: ['red'], measurements: { bust: 90, waist: 70, length: 150, junk: 1 }, price: 6500, parcelSize: 'medium', city: 'Tiranë' };
});
afterAll(close);
const add = (userId: string, listingId: string, bytes = jpeg) => addPhoto(deps, { userId, listingId }, bytes);
const published = async () => { const id = await startListing(db, a, 'Tiranë'); await saveListing(db, a, id, input); await add(a, id); expect(await publishListing(db, a, id, true)).toBe('published'); return id; };

it('knows who a dress is for, and asks for the rest', async () => {
  const id = await published(), [l] = await db.select().from(listings).where(eq(listings.id, id)); expect(l!.wearer).toBe('women'); // the form said men
  const [shoes] = await db.select().from(categories).where(eq(categories.slug, 'occasion-shoes')), [size] = await db.select().from(sizes).where(and(eq(sizes.system, 'eu_shoe'), eq(sizes.label, '43'))), pair = { ...input, categoryId: shoes!.id, sizeId: size!.id, wearer: null };
  expect(await saveListing(db, a, id, pair)).toEqual({ errors: { wearer: 'wearer' } }); expect(await saveListing(db, a, id, { ...pair, wearer: 'men' })).toBe('saved');
});
describe('photos', () => {
  it('keeps pixels only: GPS and camera data are gone, rotation is applied', async () => {
    const source = await sharp(jpeg).metadata(); expect(source.exif?.includes('SecretCam')).toBe(true); expect(source.orientation).toBe(6);
    const out = await processPhoto(jpeg); if (typeof out === 'string') throw new Error(out);
    expect([out.width, out.height]).toEqual([800, 1200]); expect(out.files).toHaveLength(3);
    for (const f of out.files) { const m = await sharp(f.data).metadata(); expect(m.format).toBe('webp'); expect(m.exif).toBeUndefined(); expect(m.xmp).toBeUndefined(); expect(f.data.includes('SecretCam')).toBe(false); }
  });
  it('judges files by content', async () => {
    expect(await processPhoto(Buffer.from('<script>alert(1)</script>'))).toBe('photo_type');
    expect(await processPhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><rect width="9" height="9"/></svg>'))).toBe('photo_type');
    expect(await processPhoto(jpeg.subarray(0, 900))).toBe('photo_type');
    expect(await processPhoto(await sharp({ create: { width: 100, height: 900, channels: 3, background: '#fff' } }).png().toBuffer())).toBe('photo_small');
  });
  it('stops at 12, even when uploads arrive together, and leaves no orphan files', async () => {
    const id = await startListing(db, a, 'Tiranë'), before = files.size, r = await Promise.all(Array.from({ length: 14 }, () => add(a, id)));
    expect(r.filter(x => x === 'photo_limit')).toHaveLength(2);
    expect((await db.select().from(listingPhotos).where(eq(listingPhotos.listingId, id))).map(p => p.position).sort((x, y) => x - y)).toEqual([...Array(12).keys()]);
    expect(files.size - before).toBe(12);
    expect(await deleteDraft(db, a, id)).toHaveLength(12);
  });
  it('reorders, and refuses to strip a public item', async () => {
    const id = await published(); await add(a, id);
    const two = await db.select().from(listingPhotos).where(eq(listingPhotos.listingId, id)).orderBy(listingPhotos.position), who = (photoId: string) => ({ userId: a, listingId: id, photoId });
    expect((await changePhoto(deps, who(two[1]!.id), 'first') as { photos: { id: string }[] }).photos.map(p => p.id)).toEqual([two[1]!.id, two[0]!.id]);
    expect(await changePhoto(deps, who(two[0]!.id), 'remove')).toHaveProperty('photos'); expect(files.has(two[0]!.path)).toBe(false);
    expect(await changePhoto(deps, who(two[1]!.id), 'remove')).toBe('photo_needed'); expect(files.has(two[1]!.path)).toBe(true);
  });
});

describe('drafts and publishing', () => {
  it('saves an unfinished draft, reuses an empty one, and publishes only when complete', async () => {
    const id = await startListing(db, a, 'Tiranë'); expect(await startListing(db, a, 'Tiranë')).toBe(id);
    expect(await saveListing(db, a, id, { ...input, price: null, sizeId: null })).toBe('saved');
    expect(await publishListing(db, a, id, false)).toEqual({ errors: { photos: 'photo_needed', price: 'price', sizeId: 'size', phone: 'phone' } });
    expect(await status(id)).toBe('draft');
    await saveListing(db, a, id, input); await add(a, id);
    expect(await publishListing(db, a, id, true)).toBe('published');
    expect((await db.select().from(listings).where(eq(listings.id, id)))[0]!.measurements).toEqual({ bust: 90, waist: 70, length: 150 });
  });
  it('drops a size from the wrong size system', async () => {
    const id = await startListing(db, a, 'Tiranë'), [shoe] = await db.select().from(sizes).where(eq(sizes.system, 'eu_shoe'));
    await saveListing(db, a, id, { ...input, sizeId: shoe!.id });
    expect((await db.select().from(listings).where(eq(listings.id, id)))[0]!.sizeId).toBeNull();
  });
  it('saves nothing when an edit would leave a public item incomplete', async () => {
    const id = await published();
    expect(await saveListing(db, a, id, { ...input, title: 'Tjetër titull', price: 100, condition: 'worn' })).toEqual({ errors: { price: 'price', photos: 'defect_needed' } });
    expect((await db.select().from(listings).where(eq(listings.id, id)))[0]).toMatchObject({ title: input.title, price: 6500 });
  });
  it('keeps the first publication date after hiding', async () => {
    const id = await published(), date = async () => (await db.select().from(listings).where(eq(listings.id, id)))[0]!.publishedAt, first = await date();
    expect(await hideListing(db, a, id)).toBe(true); expect(await publishListing(db, a, id, true)).toBe('published'); expect(await date()).toEqual(first);
  });
  it('gives another member nothing to change', async () => {
    const id = await published(), [photo] = await db.select().from(listingPhotos).where(eq(listingPhotos.listingId, id));
    expect(await saveListing(db, b, id, input)).toBe('not_found'); expect(await add(b, id)).toBe('not_found'); expect(await hideListing(db, b, id)).toBe(false);
    expect(await publishListing(db, b, id, true)).toBe('not_found'); expect(await deleteDraft(db, b, id)).toBeNull(); expect(await changePhoto(deps, { userId: b, listingId: id, photoId: photo!.id }, 'remove')).toBe('not_found');
    // and the database refuses on its own, without the application code
    expect(await asUser(db, b, tx => tx.update(listings).set({ title: 'x' }).where(eq(listings.id, id)).returning({ id: listings.id }))).toEqual([]);
    expect(await asUser(db, b, tx => tx.delete(listingPhotos).where(eq(listingPhotos.listingId, id)).returning({ id: listingPhotos.id }))).toEqual([]);
    expect(await codeOf(asUser(db, b, tx => tx.insert(listings).values({ sellerId: a })))).toBe('42501');
    expect(await codeOf(asUser(db, b, tx => tx.insert(listingPhotos).values({ listingId: id, path: 'x', width: 1, height: 1, position: 5 })))).toBe('42501');
  });
  it('does not let a seller publish by writing the status, nor system code skip the photo rule', async () => {
    const id = await startListing(db, a, 'Tiranë');
    expect(await codeOf(asUser(db, a, tx => tx.update(listings).set({ status: 'active' }).where(eq(listings.id, id))))).toBe('42501');
    expect(await codeOf(asUser(db, a, tx => tx.insert(listings).values({ sellerId: a, status: 'hidden' })))).toBe('42501');
    expect(await codeOf(db.update(listings).set({ status: 'active' }).where(eq(listings.id, await makeListing(db, a, 'draft'))))).toBe('23514');
  });
});

describe('moderation', () => {
  it('report, removal, reason for the seller, restore', async () => {
    const id = await published();
    expect(await reportListing(db, b, id, 'counterfeit', 'Etiketa')).toBe('reported'); expect(await reportListing(db, b, id, 'other', '')).toBe('reported');
    expect(await db.select().from(reports).where(eq(reports.listingId, id))).toHaveLength(1);
    expect(await reportListing(db, a, id, 'other', '')).toBe('not_found');
    expect((await moderationQueue(db, staff)).reported.find(l => l.id === id)?.reports).toEqual([{ reason: 'counterfeit', details: 'Etiketa' }]);
    expect(await decide(db, staff, id, { kind: 'remove', reason: 'counterfeit' })).toBe('done'); expect(await status(id)).toBe('removed');
    expect((await moderationQueue(db, staff)).reported.some(l => l.id === id)).toBe(false);
    expect(await removalReason(db, a, id)).toBe('counterfeit');
    expect(await asUser(db, b, tx => tx.select().from(listings).where(eq(listings.id, id)))).toEqual([]);
    expect(await publishListing(db, a, id, true)).toBe('not_found'); expect(await saveListing(db, a, id, input)).toBe('not_found');
    expect(await decide(db, staff, id, { kind: 'restore' })).toBe('done'); expect(await status(id)).toBe('hidden');
    expect((await db.select().from(auditLog).where(eq(auditLog.targetId, id))).map(x => x.action).sort()).toEqual(['listing.remove', 'listing.restore']);
  });
  it('is closed to members, and hides who reported and who decided', async () => {
    const id = await published(); await reportListing(db, b, id, 'other', '');
    await expect(moderationQueue(db, b)).rejects.toThrow('Staff only'); await expect(decide(db, b, id, { kind: 'dismiss' })).rejects.toThrow('Staff only');
    expect(await asUser(db, a, tx => tx.select().from(reports))).toEqual([]);
    expect(await codeOf(asUser(db, a, tx => tx.select({ x: moderationActions.actorId }).from(moderationActions)))).toBe('42501');
    expect(await codeOf(asUser(db, b, tx => tx.insert(reports).values({ reporterId: a, listingId: id, reason: 'other' })))).toBe('42501');
  });
  it('leaves items with a running order alone', async () => {
    const id = await makeListing(db, a); await db.update(listings).set({ status: 'reserved' }).where(eq(listings.id, id));
    expect(await decide(db, staff, id, { kind: 'remove', reason: 'other' })).toBe('busy'); expect(await decide(db, staff, randomUUID(), { kind: 'dismiss' })).toBe('not_found');
  });
});
