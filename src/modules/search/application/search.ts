import { and, arrayOverlaps, eq, gte, inArray, lte, type SQL, sql } from 'drizzle-orm';
import { cards, type ListingCardData } from '@/modules/catalog/application/read-listings';
import { asUser, type Database, type Tx } from '@/shared/db/client';
import { categories, listings, searchSynonyms, sizes } from '@/shared/db/schema';
import { PAGE_SIZE, type Search } from '../domain/filters';
import { fuzzyWords, searchQuery } from '../domain/words';

/** `close` means nothing matched the words exactly and these only look similar. */
export type SearchResult = { items: ListingCardData[]; total: number; match: 'exact' | 'close' };

/** Available items only. The database functions find IDs; the rows are read under row-level security. */
export const search = (db: Database, viewerId: string | null, s: Search): Promise<SearchResult> => asUser(db, viewerId, async tx => {
  const query = s.q ? searchQuery(s.q, await tx.select().from(searchSynonyms)) : null;
  if (s.q && !query) return { items: [], total: 0, match: 'exact' };
  const exact = await find(tx, s, query ? sql`search_listings(${query}::tsquery)` : null);
  if (exact.total || !query) return { ...exact, match: 'exact' };
  const similar = fuzzyWords(s.q);
  if (!similar.length) return { ...exact, match: 'exact' };
  const close = await find(tx, s, sql`search_similar(array[${sql.join(similar.map(w => sql`${w}`), sql`, `)}]::text[])`);
  return { ...close, match: close.total ? 'close' : 'exact' };
});

async function find(tx: Tx, s: Search, matches: SQL | null) {
  const where = and(
    eq(listings.status, 'active'),
    s.category ? inArray(listings.categoryId, tx.select({ id: categories.id }).from(categories).where(eq(categories.slug, s.category))) : undefined,
    s.wearer ? inArray(listings.wearer, [s.wearer, 'unisex']) : undefined,
    s.sizes.length ? inArray(listings.sizeId, tx.select({ id: sizes.id }).from(sizes).where(inArray(sizes.label, s.sizes))) : undefined,
    s.conditions.length ? inArray(listings.condition, s.conditions) : undefined,
    s.colours.length ? arrayOverlaps(listings.colours, s.colours) : undefined,
    s.min !== null ? gte(listings.price, s.min) : undefined, s.max !== null ? lte(listings.price, s.max) : undefined,
    s.city ? eq(listings.city, s.city) : undefined
  );
  // Materialised, so the text search runs once and not once per row.
  const base = matches ? sql`with m as materialized (select id, rank from ${matches}) ` : sql``, from = matches ? sql`${listings} join m on m.id = ${listings.id}` : sql`${listings}`;
  const order = s.sort === 'cheapest' ? sql`${listings.price} asc, ` : s.sort === 'dearest' ? sql`${listings.price} desc, ` : s.sort === 'relevant' && matches ? sql`m.rank desc, ` : sql``;
  const total = Number((await tx.execute<{ n: string }>(sql`${base}select count(*) as n from ${from} where ${where}`))[0]!.n);
  if (!total) return { items: [], total };
  const page = await tx.execute<{ id: string }>(sql`${base}select ${listings.id} as id from ${from} where ${where} order by ${order}${listings.publishedAt} desc, ${listings.id} desc limit ${PAGE_SIZE} offset ${(s.page - 1) * PAGE_SIZE}`);
  const ids = page.map(r => r.id), found = new Map((ids.length ? await cards(tx, inArray(listings.id, ids), PAGE_SIZE) : []).map(c => [c.id, c]));
  return { items: ids.flatMap(id => found.get(id) ?? []), total };
}
