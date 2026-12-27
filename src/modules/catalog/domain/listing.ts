export const conditions = ['new_with_tags', 'new_without_tags', 'very_good', 'good', 'worn'] as const;
export const wearers = ['women', 'men', 'unisex'] as const;
export const parcelSizes = ['small', 'medium', 'large'] as const;
export const colours = ['black', 'white', 'ivory', 'beige', 'grey', 'silver', 'gold', 'yellow', 'orange', 'red', 'cherry', 'pink', 'purple', 'blue', 'green', 'brown', 'multi'] as const;
/** Order in which measurements are asked for and shown: top to bottom, as you measure. */
const measureOrder = ['chest', 'bust', 'waist', 'sleeve', 'inseam', 'width', 'length', 'heel'];
export const byMeasureOrder = (a: { key: string }, b: { key: string }) => measureOrder.indexOf(a.key) - measureOrder.indexOf(b.key);
export type Condition = (typeof conditions)[number];
export type Wearer = (typeof wearers)[number];
export type ParcelSize = (typeof parcelSizes)[number];
export type Colour = (typeof colours)[number];
export const MAX_PHOTOS = 12, MAX_COLOURS = 3, LIMITS = { title: 80, description: 2000, brand: 40, material: 60 } as const;
const MAX_PRICE = 10_000_000, MAX_CM = 400;

export type ListingInput = {
  title: string; description: string; brand: string; material: string; categoryId: string | null; sizeId: string | null; condition: Condition | null; wearer: Wearer | null;
  colours: Colour[]; measurements: Record<string, number>; price: number | null; parcelSize: ParcelSize | null; city: string | null;
};
export type ListingErrors = Partial<Record<'photos' | 'title' | 'description' | 'brand' | 'material' | 'categoryId' | 'sizeId' | 'wearer' | 'condition' | 'price' | 'parcelSize' | 'city' | 'phone' | `m_${string}`, ListingErrorKey>>;
export type ListingErrorKey = 'photo_needed' | 'defect_needed' | 'title' | 'description' | 'category' | 'size' | 'wearer' | 'condition' | 'price' | 'parcel' | 'city' | 'measurement' | 'contact' | 'phone';

/** "6500", "6 500" and "6.500" are the same price. Anything else, such as "65,5", is not a price. */
export function parsePrice(raw: string): number | null {
  const s = raw.replace(/\s/g, ''), digits = /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replaceAll('.', '') : s, n = /^\d{1,9}$/.test(digits) ? Number(digits) : 0;
  return n > 0 && n <= MAX_PRICE ? n : null;
}
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => uuid.test(s);
const oneOf = <T extends string>(list: readonly T[], v: string) => (list.includes(v as T) ? (v as T) : null);

/** Untrusted form to typed input. A draft may be incomplete, so bad or empty values become null here and are reported on publishing. */
export function readListing(form: FormData, cities: readonly string[]): ListingInput {
  const text = (k: string, max: number) => { const v = form.get(k); return typeof v === 'string' ? v.trim().slice(0, max) : ''; };
  const id = (k: string) => { const v = text(k, 36); return isUuid(v) ? v : null; };
  const measurements: Record<string, number> = {};
  for (const [k, v] of form) if (/^m_[a-z]{1,20}$/.test(k) && typeof v === 'string' && /^\d{1,3}$/.test(v.trim())) { const n = Number(v); if (n > 0 && n <= MAX_CM) measurements[k.slice(2)] = n; }
  return {
    title: text('title', LIMITS.title), description: text('description', LIMITS.description), brand: text('brand', LIMITS.brand), material: text('material', LIMITS.material),
    categoryId: id('categoryId'), sizeId: id('sizeId'), condition: oneOf(conditions, text('condition', 30)), wearer: oneOf(wearers, text('wearer', 10)), colours: [...new Set(form.getAll('colours').flatMap(v => oneOf(colours, String(v)) ?? []))].slice(0, MAX_COLOURS),
    measurements, price: parsePrice(text('price', 20)), parcelSize: oneOf(parcelSizes, text('parcelSize', 10)), city: oneOf(cities, text('city', 40))
  };
}

/** Phone numbers, emails and links: deals made outside the site leave the buyer without help. */
export function hasContact(text: string): boolean {
  return /[\w.+-]+@[\w-]+\.\w{2,}/.test(text) || /(https?:\/\/|www\.|wa\.me|\b[\w-]+\.(com|al|net|org)\b)/i.test(text) || /(?:\+|00)?355[\s./-]*6[\s./-]*[6-9](?:[\s./-]*\d){7}/.test(text) || /(?<!\d)06[\s./-]*[6-9](?:[\s./-]*\d){7}(?!\d)/.test(text);
}
export const needsDefectPhoto = (c: Condition | null) => c === 'good' || c === 'worn';

export type PublishContext = { photos: { showsDefect: boolean }[]; required: string[]; needsSize: boolean; minPrice: number; phoneVerified: boolean };
export function publishErrors(l: Omit<ListingInput, 'brand' | 'material'> & { brand?: string | null; material?: string | null }, c: PublishContext): ListingErrors {
  const e: ListingErrors = {};
  if (!c.photos.length) e.photos = 'photo_needed'; else if (needsDefectPhoto(l.condition) && !c.photos.some(p => p.showsDefect)) e.photos = 'defect_needed';
  if (l.title.length < 5) e.title = 'title';
  if (l.description.length < 20) e.description = 'description';
  for (const k of ['title', 'description', 'brand', 'material'] as const) if (hasContact(l[k] ?? '')) e[k] = 'contact';
  if (!l.categoryId) e.categoryId = 'category';
  if (c.needsSize && !l.sizeId) e.sizeId = 'size';
  if (l.categoryId && !l.wearer) e.wearer = 'wearer';
  if (!l.condition) e.condition = 'condition';
  for (const k of c.required) if (!l.measurements[k]) e[`m_${k}`] = 'measurement';
  if (l.price === null || l.price < c.minPrice) e.price = 'price';
  if (!l.parcelSize) e.parcelSize = 'parcel';
  if (!l.city) e.city = 'city';
  if (!c.phoneVerified) e.phone = 'phone';
  return e;
}
