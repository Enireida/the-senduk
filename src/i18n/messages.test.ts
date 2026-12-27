import { expect, it } from 'vitest';
import en from '../../messages/en.json';
import sq from '../../messages/sq.json';
const flat = (o: object, p = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : flat(v as object, `${p}${k}.`)));
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
it('has the same keys and placeholders in both languages', () => { const a = flat(sq), b = Object.fromEntries(flat(en)); expect(a.map(x => x[0]).sort()).toEqual(Object.keys(b).sort()); for (const [k, v] of a) expect(holes(b[k]!), k).toBe(holes(v)); });
it('keeps the brand name out of the texts', () => expect(flat(sq).concat(flat(en)).filter(([, v]) => /\bsenduk\b/i.test(v))).toEqual([]));
