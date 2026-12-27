import { createHash } from 'node:crypto';
import { and, eq, like } from 'drizzle-orm';
import { connect, type Database } from '../src/shared/db/client';
import * as s from '../src/shared/db/schema';
import { buyerFee } from '../src/shared/money';
import { photos } from './demo-photos.json';

type Status = (typeof s.orderStatus.enumValues)[number];
/** The route each seeded order took. Must match the state machine in docs/PLAN.md. */
const before: Record<Status, Status[]> = (() => {
  const start: Status[] = ['DRAFT', 'AWAITING_CONFIRMATION'], ready: Status[] = [...start, 'CONFIRMED', 'READY_TO_SHIP'], moving: Status[] = [...ready, 'IN_TRANSIT'], got: Status[] = [...moving, 'DELIVERED'];
  return { DRAFT: [], AWAITING_CONFIRMATION: ['DRAFT'], AWAITING_PAYMENT: ['DRAFT'], EXPIRED: start, CONFIRMED: start, READY_TO_SHIP: [...start, 'CONFIRMED'], CANCELLED: [...start, 'CONFIRMED'], IN_TRANSIT: ready, DELIVERED: moving, REFUSED: moving, LOST: moving, RETURNING: [...moving, 'REFUSED'], RETURNED: [...moving, 'REFUSED', 'RETURNING'], COMPLETED: got, DISPUTED: got, REFUNDED: [...got, 'DISPUTED'] };
})();
const people = ['elira', 'ardit', 'mirela', 'blerim', 'anila', 'gentian', 'drita', 'ilir', 'teuta', 'arben', 'vjosa', 'luan', 'jonida', 'besnik', 'rudina', 'altin', 'majlinda', 'erion', 'valbona', 'fatos', 'ornela', 'kujtim', 'suela', 'dritan', 'albana', 'petrit', 'entela', 'sokol', 'manjola', 'genc'];
/** One for each person above. Bridal items belong to the people in even places (0, 2, 4...), and the founder wants none in Elbasan, so Elbasan stays in an odd place. */
const towns = ['Tiranë', 'Durrës', 'Shkodër', 'Korçë', 'Rrëshen', 'Elbasan', 'Berat', 'Fier', 'Lezhë', 'Rubik', 'Kukës', 'Tiranë', 'Peshkopi', 'Laç', 'Bajram Curri', 'Vlorë', 'Pukë', 'Koplik', 'Burrel', 'Shkodër', 'Tiranë', 'Shëngjin', 'Mamurras', 'Krujë', 'Durrës', 'Pogradec', 'Fushë-Arrëz', 'Krumë', 'Gjirokastër', 'Bulqizë'];
const townOf = (person: number) => towns[person % people.length]!;
const kinds = [
  { slug: 'gowns', art: 'gown', size: 'letter', price: [3500, 12000], parcel: 'medium' },
  { slug: 'bridal', art: 'bridal', size: 'letter', price: [15000, 60000], parcel: 'large' },
  { slug: 'suits', art: 'suit', size: 'eu_suit', price: [5000, 18000], parcel: 'medium' },
  { slug: 'occasion-shoes', art: 'shoes', size: 'eu_shoe', price: [1500, 6000], parcel: 'small' },
  { slug: 'occasion-bags', art: 'bag', size: 'one', price: [900, 4500], parcel: 'small' },
  { slug: 'shawls', art: 'shawl', size: 'one', price: [800, 4000], parcel: 'small' }
] as const;
const measures: Record<string, [string, number, number][]> = { gowns: [['bust', 80, 110], ['waist', 62, 92], ['length', 110, 160]], bridal: [['bust', 80, 110], ['waist', 62, 92], ['length', 140, 170]], suits: [['chest', 92, 120], ['sleeve', 60, 68]], 'occasion-shoes': [['heel', 4, 11]], 'occasion-bags': [['width', 18, 32]], shawls: [['length', 150, 210]] };
const order = [0, 2, 3, 0, 1, 4, 0, 5], COUNT = 300;
/** The kind of item number `i`, with a real photo of such a thing and the title and colour that belong to it. */
const demo = (i: number) => {
  const kind = order[i % 8]!, k = kinds[kind]!, same = (list: number[]) => list.filter(o => o === kind).length, mine = photos.filter(p => p.file.startsWith(`${k.art}-`));
  return { k, photo: mine[(Math.floor(i / 8) * same(order) + same(order.slice(0, i % 8))) % mine.length]! };
};
/** Same data on every machine. */
const uid = (key: string) => { const h = createHash('sha256').update(key).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const rnd = (key: string, n: number) => parseInt(createHash('sha256').update('r' + key).digest('hex').slice(0, 8), 16) % n;

/** For databases filled with an older version of this file: demo items and people get their photo, title, colour and town. Touches nothing else. */
async function refresh(db: Database) {
  const [first] = await db.select({ title: s.listings.title, city: s.listings.city }).from(s.listings).where(eq(s.listings.id, uid('listing4')));
  if (!first || (first.title === demo(4).photo.title && first.city === townOf(4))) return;
  await db.transaction(async tx => {
    for (let i = 0; i < people.length; i++) await tx.update(s.profiles).set({ city: townOf(i) }).where(eq(s.profiles.userId, uid('user' + i)));
    for (let i = 0; i < COUNT; i++) {
      const { photo } = demo(i), id = uid('listing' + i);
      await tx.update(s.listings).set({ title: photo.title, colours: [photo.colour], city: townOf(i) }).where(eq(s.listings.id, id));
      await tx.update(s.listingPhotos).set({ path: `/seed/${photo.file}.webp` }).where(and(eq(s.listingPhotos.listingId, id), like(s.listingPhotos.path, '/seed/%')));
    }
  });
}
export async function seed(db: Database) {
  if ((await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.id, uid('user0')))).length) { await refresh(db); return false; }
  const hour = 3600_000, now = Date.now(), ago = (h: number) => new Date(now - h * hour);
  await db.transaction(async tx => {
    const cats = await tx.select().from(s.categories), sizes = await tx.select().from(s.sizes);
    await tx.insert(s.users).values(people.map((p, i) => ({ id: uid('user' + i), email: `${p}@example.test`, phone: `+35569${String(9000000 + i)}`, phoneVerifiedAt: ago(900), adultConfirmedAt: ago(900), createdAt: ago(1000) })));
    await tx.insert(s.profiles).values(people.map((p, i) => ({ userId: uid('user' + i), username: p, city: townOf(i), bio: i % 3 ? '' : 'Shes veshje që i kam mbajtur pak dhe me kujdes.' })));
    const rows = Array.from({ length: COUNT }, (_, i) => {
      const { k, photo } = demo(i), fit = sizes.filter(z => z.system === k.size), [low, high] = k.price;
      const status = i < 32 ? 'active' : i % 23 === 0 ? 'draft' : i % 19 === 0 ? 'hidden' : 'active';
      return { photo, row: { id: uid('listing' + i), sellerId: uid('user' + (i % 30)), status: status as 'active' | 'draft' | 'hidden', title: photo.title, description: 'I veshur pak dhe i ruajtur me kujdes. Përmasat i gjen më poshtë.', measurements: Object.fromEntries((measures[k.slug] ?? []).map(([key, from, to]) => [key, from + rnd(key + i, to - from)])), material: ['Saten', 'Pambuk', 'Mëndafsh', null][rnd('m' + i, 4)], categoryId: cats.find(c => c.slug === k.slug)!.id, sizeId: fit[rnd('s' + i, fit.length)]!.id, condition: (['new_with_tags', 'new_without_tags', 'very_good'] as const)[rnd('c' + i, 3)]!, colours: [photo.colour], price: low + Math.floor(rnd('p' + i, high - low) / 100) * 100, parcelSize: k.parcel, city: townOf(i), publishedAt: status === 'draft' ? null : ago(i < 32 ? 400 + i : i / 2) } };
    });
    await tx.insert(s.listings).values(rows.map(r => r.row));
    await tx.insert(s.listingPhotos).values(rows.map(({ photo, row }) => ({ listingId: row.id, path: `/seed/${photo.file}.webp`, width: 900, height: 1200, position: 0, processedAt: new Date() })));

    await tx.insert(s.reports).values([40, 41, 45].map((n, i) => ({ reporterId: uid('user' + ((n + 3) % 30)), listingId: uid('listing' + n), reason: ['counterfeit', 'wrong_info', 'stolen_photos'][i]!, details: i ? '' : 'Etiketa nuk duket origjinale.' })));
    const statuses = s.orderStatus.enumValues, free = new Set<Status>(['EXPIRED', 'CANCELLED', 'RETURNED', 'REFUNDED']);
    for (let i = 0; i < statuses.length * 2; i++) {
      const status = statuses[i % statuses.length]!, item = rows[i]!.row, sellerId = item.sellerId, buyerId = uid('user' + ((i + 7) % 30)), orderId = uid('order' + i), path = [...before[status], status];
      const shippingTotal = 300, fee = buyerFee(item.price, { fixed: 50, bps: 500 }), total = item.price + shippingTotal + fee, card = status === 'AWAITING_PAYMENT';
      await tx.insert(s.orders).values({ id: orderId, number: `SD-${String(1001 + i)}`, buyerId, sellerId, status, version: path.length - 1, paymentMethod: card ? 'card' : 'cod', itemsTotal: item.price, shippingTotal, buyerFee: fee, total, feeRules: { fixed: 50, bps: 500 }, shippingAddress: { municipality: 'Tiranë', locality: 'Tiranë', landmark: 'Adresë prove' }, createdAt: ago(200 - i) });
      await tx.insert(s.orderItems).values({ orderId, listingId: item.id, title: item.title, price: item.price, active: !free.has(status) });
      await tx.insert(s.orderEvents).values(path.map((toStatus, n) => ({ orderId, fromStatus: path[n - 1] ?? null, toStatus, actorType: 'seed', createdAt: ago(200 - i - n * 6) })));
      if (status === 'COMPLETED') await tx.update(s.listings).set({ status: 'sold' }).where(eq(s.listings.id, item.id));
      else if (!free.has(status)) await tx.update(s.listings).set({ status: 'reserved' }).where(eq(s.listings.id, item.id));
    }
  });
  return true;
}
export async function seedUrl(url: string) {
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw new Error('Seed data is only for a local database.');
  const { db, close } = connect(url, 1);
  try { return await seed(db); } finally { await close(); }
}
