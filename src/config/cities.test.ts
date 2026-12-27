import { expect, it } from 'vitest';
import { cities, counties } from './cities';
it('lists every place once, in twelve counties', () => { expect(Object.keys(counties)).toHaveLength(12); expect(new Set(cities).size).toBe(cities.length); });
it('keeps the places members already chose', () => expect(cities).toEqual(expect.arrayContaining(['Tiranë', 'Durrës', 'Vlorë', 'Shkodër', 'Elbasan', 'Fier', 'Korçë', 'Berat', 'Lushnjë', 'Kavajë', 'Pogradec', 'Gjirokastër', 'Sarandë', 'Lezhë', 'Kukës', 'Peshkopi', 'Krujë', 'Kamëz', 'Laç', 'Burrel', 'Librazhd', 'Gramsh', 'Përmet', 'Tepelenë', 'Himarë'])));
