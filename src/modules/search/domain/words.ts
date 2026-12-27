/** Must give the same letters as `search_fold` in the database (tested together). */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const skipped = new Set('i e a te se me per nga ne dhe ose the for with and of in or to'.split(' '));
export const MAX_WORDS = 8;
export const words = (query: string) => [...new Set((fold(query).match(/[a-z0-9]+/g) ?? []).filter(w => !skipped.has(w)))].slice(0, MAX_WORDS);

const endings = ['eve', 'ave', 'esh', 'ash', 'ine', 'et', 'at', 'it', 'in', 'en', 'es', 've', 'a', 'e', 'i', 'u'];
/** Cuts one Albanian ending: `fustani`, `fustane`, `fustanin` -> `fustan`. A small rule list, not a grammar: words are matched by their beginning, so cutting little is safe. */
export function stem(word: string) { const e = endings.find(x => word.endsWith(x) && word.length - x.length >= 4); return e ? word.slice(0, -e.length) : word; }

function forms(word: string): string[] {
  const s = stem(word);
  if (s.length < 4) return [s]; // short words match whole, otherwise `blu` would find `bluzë`
  const short = word.length === 4 && /[aei]$/.test(word) ? word.slice(0, 3) : null; // `taka` and `takë`, `kuqe` and `kuq`
  return short ? [`${word}:*`, short, short + 'a', short + 'e', short + 'i'] : [`${s}:*`];
}
const bare = (form: string) => form.replace(':*', '');
export type Synonym = { word: string; group: string };
/** A Postgres `tsquery`: every word is needed, in any of its forms or synonyms. Holds only a-z, 0-9 and our own operators. */
export function searchQuery(query: string, synonyms: readonly Synonym[]): string | null {
  const parts = words(query).map(w => {
    const own = forms(w).map(bare), groups = new Set(synonyms.filter(s => forms(s.word).some(f => own.includes(bare(f)))).map(s => s.group));
    return `(${[...new Set([w, ...synonyms.filter(s => groups.has(s.group)).map(s => s.word)].flatMap(forms))].join(' | ')})`;
  });
  return parts.length ? parts.join(' & ') : null;
}
/** Words long enough to forgive a typing mistake in. Long ones lose their ending, short ones need every letter. */
export const fuzzyWords = (query: string) => words(query).filter(w => w.length >= 4 && !/\d/.test(w)).map(w => (w.length >= 7 ? stem(w) : w));
