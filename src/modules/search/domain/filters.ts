import { cities } from '@/config/cities';
import { type Colour, colours, type Condition, conditions } from '@/modules/catalog/domain/listing';

export const sorts = ['relevant', 'newest', 'cheapest', 'dearest'] as const;
export type Sort = (typeof sorts)[number];
export const PAGE_SIZE = 24, MAX_PAGE = 100, MAX_QUERY = 80;
export const forWhom = ['women', 'men'] as const;
export type Search = { q: string; category: string | null; wearer: (typeof forWhom)[number] | null; sizes: string[]; conditions: Condition[]; colours: Colour[]; min: number | null; max: number | null; city: string | null; sort: Sort; page: number };
/** What `searchParams` and `URLSearchParams` can both provide. */
export type RawQuery = Record<string, string | string[] | undefined>;
export const rawQuery = (p: URLSearchParams | FormData): RawQuery => Object.fromEntries([...new Set(p.keys())].map(k => [k, p.getAll(k).filter(v => typeof v === 'string')]));

const pick = <T extends string>(all: readonly T[], given: string[]) => all.filter(x => given.includes(x));
/** Reads the address bar, so anything can be in here. Unknown values are dropped, never an error. */
export function readSearch(raw: RawQuery): Search {
  const list = (k: string) => [raw[k] ?? []].flat().slice(0, 40), one = (k: string) => (list(k)[0] ?? '').trim();
  const price = (k: string) => { const s = one(k).replace(/[\s.,]/g, ''); return /^\d{1,8}$/.test(s) && Number(s) > 0 ? Number(s) : null; };
  const q = one('q').replace(/\s+/g, ' ').slice(0, MAX_QUERY).trim(), category = /^[a-z0-9-]{1,40}$/.test(one('category')) ? one('category') : null;
  let min = price('min'), max = price('max');
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  const sort = pick(sorts, [one('sort')])[0], page = /^\d{1,3}$/.test(one('page')) ? Math.min(Math.max(Number(one('page')), 1), MAX_PAGE) : 1;
  return {
    q, category, min, max, page,
    wearer: pick(forWhom, [one('wearer')])[0] ?? null,
    sizes: category ? [...new Set(list('size'))].filter(s => s.length > 0 && s.length <= 12).sort() : [], // sizes only mean something inside a category
    conditions: pick(conditions, list('condition')), colours: pick(colours, list('colour')), city: pick(cities, [one('city')])[0] ?? null,
    sort: sort && (sort !== 'relevant' || q) ? sort : q ? 'relevant' : 'newest'
  };
}
/** The shortest address for a search: defaults are left out, order is fixed. */
export function toQuery(s: Search): Record<string, string | string[]> {
  const all = { q: s.q, category: s.category, wearer: s.wearer, size: s.sizes, condition: s.conditions, colour: s.colours, min: s.min, max: s.max, city: s.city, sort: s.sort === (s.q ? 'relevant' : 'newest') ? null : s.sort, page: s.page > 1 ? s.page : null };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => (Array.isArray(v) ? v.length : v)).map(([k, v]) => [k, Array.isArray(v) ? v : String(v)]));
}
export const countFilters = (s: Search) => [s.category, s.wearer, s.min ?? s.max, s.city].filter(x => x !== null).length + s.sizes.length + s.conditions.length + s.colours.length;
