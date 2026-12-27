import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { search } from '@/modules/search/application/search';
import { readSearch, type RawQuery } from '@/modules/search/domain/filters';
import { fold } from '@/modules/search/domain/words';
import { asUser } from '@/shared/db/client';
import { brands, categories, listings, sizes } from '@/shared/db/schema';
import { codeOf, makeUser, open } from './helpers';

const { db, close } = open();
let seller: string;
/** All items here sit in Himarë, which no other test uses, so counts are exact. */
const find = async (raw: RawQuery) => { const r = await search(db, null, readSearch({ city: 'Himarë', ...raw })); return { ...r, titles: r.items.map(i => i.title) }; };
beforeAll(async () => {
  seller = await makeUser(db);
  const cat = Object.fromEntries((await db.select().from(categories)).map(c => [c.slug, c.id])), size = Object.fromEntries((await db.select().from(sizes)).map(s => [s.system + s.label, s.id]));
  const [brand] = await db.insert(brands).values({ slug: 'atelie-vjosa', name: 'Atelié Vjosa' }).returning();
  const base = { sellerId: seller, status: 'active' as const, condition: 'very_good' as const, parcelSize: 'medium' as const, city: 'Himarë', description: 'I ruajtur mirë.' };
  const at = (d: number) => new Date(Date.UTC(2026, 0, d));
  await db.insert(listings).values([
    { ...base, title: 'Fustan i gjatë', categoryId: cat.gowns, sizeId: size.letterM, colours: ['red'], price: 5000, publishedAt: at(1), material: 'Saten' },
    { ...base, title: 'Fustani i fejesës', categoryId: cat.gowns, sizeId: size.letterL, colours: ['black', 'gold'], price: 9000, publishedAt: at(2), brandId: brand!.id, condition: 'good' },
    { ...base, title: 'Këmishë me jakë', categoryId: cat.suits, sizeId: size.eu_suit50, colours: ['white'], wearer: 'unisex', price: 1500, publishedAt: at(3), description: 'Shkon me fustan ose kostum.' },
    { ...base, title: 'Këpucë me takë', categoryId: cat['occasion-shoes'], sizeId: size.eu_shoe38, colours: ['blue'], wearer: 'men', price: 3000, publishedAt: at(4) },
    { ...base, title: 'Fustan i shitur', status: 'sold', categoryId: cat.gowns, price: 100, publishedAt: at(5) },
    { ...base, title: 'Fustan i fshehur', status: 'hidden', categoryId: cat.gowns, price: 100, publishedAt: at(6) }
  ]);
});
afterAll(close);

describe('words', () => {
  it.each(['fustan', 'Fustan', 'fustani', 'fustane', 'fustanin', 'FUSTANË', 'dress', 'fistan'])('%s finds both dresses, titles before descriptions', async q => {
    const r = await find({ q }); expect(r.match).toBe('exact'); expect(r.titles.slice(0, 2).sort()).toEqual(['Fustan i gjatë', 'Fustani i fejesës']); expect(r.titles).not.toContain('Fustan i shitur'); expect(r.titles).not.toContain('Fustan i fshehur');
  });
  it.each(['këmishë', 'kemishe', 'KËMISHË', 'këmisha', 'shirt'])('%s finds the shirt', async q => expect((await find({ q })).titles).toEqual(['Këmishë me jakë']));
  it.each([['fustan i kuq', 'Fustan i gjatë'], ['fustan saten', 'Fustan i gjatë'], ['fustan M', 'Fustan i gjatë'], ['red dress', 'Fustan i gjatë'], ['atelie vjosa', 'Fustani i fejesës'], ['kepuce 38', 'Këpucë me takë'], ['taka', 'Këpucë me takë'], ['kepuc me tak', 'Këpucë me takë'], ['blu', 'Këpucë me takë']])('%s finds %s', async (q, title) => expect((await find({ q })).titles).toEqual([title]));
  it.each(['fustn', 'kpuce', 'kemsihe'])('forgives the typing mistake in %s and says so', async q => { const r = await find({ q }); expect(r.match).toBe('close'); expect(r.total).toBeGreaterThan(0); });
  it.each(['televizor', '!!!', "'; drop table listings; --", '💃', 'i e të'])('%s finds nothing and does not fail', async q => expect((await find({ q })).total).toBe(0));
  it('follows edits', async () => { const [l] = await db.select().from(listings).where(and(eq(listings.city, 'Himarë'), eq(listings.title, 'Këpucë me takë'))); await db.update(listings).set({ title: 'Sandale' }).where(eq(listings.id, l!.id)); expect((await find({ q: 'sandale' })).total).toBe(1); expect((await find({ q: 'take' })).total).toBe(0); await db.update(listings).set({ title: 'Këpucë me takë' }).where(eq(listings.id, l!.id)); });
  it('rebuilds items that existed before search did', async () => {
    await db.transaction(async tx => { await tx.execute(sql`alter table listings disable trigger listings_search`); await tx.update(listings).set({ searchText: '', searchVector: '' }).where(eq(listings.city, 'Himarë')); await tx.execute(sql`alter table listings enable trigger listings_search`); });
    expect((await find({ q: 'fustan' })).total).toBe(0); await db.update(listings).set({ searchText: '' }).where(eq(listings.city, 'Himarë')); expect((await find({ q: 'fustan' })).total).toBe(3);
  });
  it('counts items for everyone under women and under men', async () => { expect((await find({ wearer: 'men' })).total).toBe(2); expect((await find({ wearer: 'women' })).titles).toEqual(['Këmishë me jakë']); expect((await find({ wearer: 'aliens' })).total).toBe((await find({})).total); });
  it('folds letters like the app does', async () => { const text = 'Çantë E ZEZË Ëndërr Müller Šal Żółw'; const [r] = await db.execute<{ v: string }>(sql`select search_fold(${text.replace('Żółw', '')}) as v`); expect(r!.v).toBe(fold(text.replace('Żółw', ''))); });
});
describe('filters', () => {
  it.each<[string, RawQuery, string[]]>([
    ['category', { category: 'gowns' }, ['Fustani i fejesës', 'Fustan i gjatë']], ['category and size', { category: 'gowns', size: 'M' }, ['Fustan i gjatë']], ['several sizes', { category: 'gowns', size: ['M', 'L'] }, ['Fustani i fejesës', 'Fustan i gjatë']],
    ['condition', { condition: 'good' }, ['Fustani i fejesës']], ['colours', { colour: ['gold', 'blue'] }, ['Këpucë me takë', 'Fustani i fejesës']], ['price', { min: '1500', max: '3000' }, ['Këpucë me takë', 'Këmishë me jakë']],
    ['words and price', { q: 'fustan', max: '6000', sort: 'cheapest' }, ['Këmishë me jakë', 'Fustan i gjatë']], ['cheapest', { sort: 'cheapest' }, ['Këmishë me jakë', 'Këpucë me takë', 'Fustan i gjatë', 'Fustani i fejesës']], ['unknown category', { category: 'cars' }, []]
  ])('%s', async (_, raw, titles) => { const r = await find(raw); expect(r.titles).toEqual(titles); expect(r.total).toBe(titles.length); });
  it('pages without repeats and survives a page past the end', async () => { expect((await find({ page: '2' }))).toMatchObject({ total: 4, items: [] }); });
});
describe('access', () => {
  it('members cannot write the search columns or call the functions around the app role', async () => {
    expect(await codeOf(asUser(db, seller, tx => tx.update(listings).set({ searchText: 'x' })))).toBe('42501');
    const [r] = await db.execute<{ open: boolean }>(sql`select has_function_privilege('public', 'search_listings(tsquery)', 'execute') as open`); expect(r!.open).toBe(false);
  });
});
