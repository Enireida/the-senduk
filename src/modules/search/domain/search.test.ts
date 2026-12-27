import { describe, expect, it } from 'vitest';
import { countFilters, rawQuery, readSearch, toQuery } from './filters';
import { fold, searchQuery, stem, words } from './words';

describe('words', () => {
  it('ignores Albanian marks and case', () => { expect(fold('KËMISHË Çantë')).toBe('kemishe cante'); expect(words('Këmishë')).toEqual(words('kemishe')); });
  it('drops small words and symbols', () => expect(words("Fustan i gjatë, për 'dasmë' & | ! :*")).toEqual(['fustan', 'gjate', 'dasme']));
  it.each(['fustan', 'fustani', 'fustane', 'fustanin', 'fustanit', 'fustanet', 'fustaneve'])('%s has the stem fustan', w => expect(stem(w)).toBe('fustan'));
  it('leaves short words alone', () => { expect(stem('blu')).toBe('blu'); expect(stem('saten')).toBe('saten'); });
  it('builds a query from safe characters only', () => {
    expect(searchQuery("a'); drop table listings; -- :* <-> !", [])).toMatch(/^[a-z0-9 ()|&:*]+$/);
    expect(searchQuery('  !? ', [])).toBeNull();
    expect(searchQuery('fustan', [{ word: 'fustan', group: 'd' }, { word: 'dress', group: 'd' }, { word: 'bag', group: 'b' }])).toBe('(fustan:* | dress:*)');
  });
});
describe('filters', () => {
  it('survive a round trip through the address bar', () => {
    const s = readSearch({ q: ' fustan  i kuq ', category: 'gowns', size: ['M', 'L'], condition: 'good', colour: ['red', 'cherry'], min: '1.000', max: '9000', city: 'Korçë', sort: 'cheapest', page: '3' });
    expect(readSearch(toQuery(s))).toEqual(s); expect(s).toMatchObject({ q: 'fustan i kuq', min: 1000, sizes: ['L', 'M'], page: 3 }); expect(countFilters(s)).toBe(8);
    const p = new URLSearchParams(); for (const [k, v] of Object.entries(toQuery(s))) for (const x of [v].flat()) p.append(k, x);
    expect(readSearch(rawQuery(p))).toEqual(s);
  });
  it('drops what it does not know', () => expect(toQuery(readSearch({ category: "x' or 1=1", size: 'M', condition: 'perfect', colour: ['red', 'nope'], min: '-5', max: 'abc', city: 'Paris', sort: 'random', page: '-1' }))).toEqual({ colour: ['red'] }));
  it('turns a reversed price range around', () => expect(readSearch({ min: '900', max: '100' })).toMatchObject({ min: 100, max: 900 }));
  it('sorts by relevance only with words', () => { expect(readSearch({}).sort).toBe('newest'); expect(readSearch({ sort: 'relevant' }).sort).toBe('newest'); expect(readSearch({ q: 'x' }).sort).toBe('relevant'); });
});
