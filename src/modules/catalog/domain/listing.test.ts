import { describe, expect, it } from 'vitest';
import { hasContact, parsePrice, publishErrors, readListing } from './listing';
const form = (o: Record<string, string | string[]>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) f.append(k, x); return f; };
const full = { title: 'Fustan i gjatë', description: 'I veshur një herë, në dasmë.', brand: '', material: '', categoryId: 'x', sizeId: 'x', condition: 'very_good' as const, wearer: 'women' as const, colours: [], measurements: { bust: 90 }, price: 3000, parcelSize: 'small' as const, city: 'Tiranë' };
const ctx = { photos: [{ showsDefect: false }], required: ['bust'], needsSize: true, minPrice: 300, phoneVerified: true };

it('reads prices the way people write them', () => { expect(['6500', '6 500', '6.500', '1.250.000'].map(parsePrice)).toEqual([6500, 6500, 6500, 1250000]); expect(['', '0', '-5', '65.5', '65,5', '12a', '99999999'].map(parsePrice)).toEqual(Array(7).fill(null)); });
describe('contact details', () => {
  it.each(['Më shkruaj 069 123 4567', '+355 69 12 34 567', '0671234567', 'ana@example.com', 'shiko www.dyqani.al', 'wa.me/355', 'instagram.com/x'])('finds %s', s => expect(hasContact(s)).toBe(true));
  it.each(['Gjoksi 90, beli 70, gjatësia 145', 'Blerë 25000 lekë në 2023', 'Masa 38.Ngjyra e kuqe', 'Kodi 1234567890123'])('allows %s', s => expect(hasContact(s)).toBe(false));
});
it('drops values it does not know and keeps the rest', () => {
  const r = readListing(form({ title: '  Fustan  ', condition: 'perfect', colours: ['red', 'red', 'neon', 'blue', 'green', 'pink'], m_bust: '90', m_waist: '9999', 'm_<x>': '5', price: 'falas', city: 'Paris', categoryId: "' or 1=1", status: 'active', sellerId: 'x' }), ['Tiranë']);
  expect(r).toEqual({ title: 'Fustan', description: '', brand: '', material: '', categoryId: null, sizeId: null, condition: null, wearer: null, colours: ['red', 'blue', 'green'], measurements: { bust: 90 }, price: null, parcelSize: null, city: null });
});
it('publishes only complete listings', () => {
  expect(publishErrors(full, ctx)).toEqual({});
  expect(publishErrors({ ...full, title: 'Fu', description: 'Thirr 0691234567 për më shumë', measurements: {}, price: 299, sizeId: null }, { ...ctx, phoneVerified: false })).toEqual({ title: 'title', description: 'contact', sizeId: 'size', m_bust: 'measurement', price: 'price', phone: 'phone' });
});
it('asks who an item is for once the category is known', () => { expect(publishErrors({ ...full, wearer: null }, ctx)).toEqual({ wearer: 'wearer' }); expect(publishErrors({ ...full, wearer: null, categoryId: null }, ctx)).toEqual({ categoryId: 'category' }); expect(readListing(form({ wearer: 'aliens' }), []).wearer).toBeNull(); });
it('asks for a defect photo below very good', () => {
  expect(publishErrors({ ...full, condition: 'good' }, ctx).photos).toBe('defect_needed');
  expect(publishErrors({ ...full, condition: 'worn' }, { ...ctx, photos: [{ showsDefect: true }] })).toEqual({});
  expect(publishErrors(full, { ...ctx, photos: [] }).photos).toBe('photo_needed');
});
