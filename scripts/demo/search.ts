/** Search for the demo, in the browser. Same address rules and word rules as the real page, without the server. Where the real page forgives typing mistakes, this one shows items that have some of the words. */
import messages from '../../messages/sq.json';
import { countFilters, PAGE_SIZE, type RawQuery, rawQuery, readSearch, type Search, toQuery } from '../../src/modules/search/domain/filters';
import { searchQuery, type Synonym } from '../../src/modules/search/domain/words';
import { formatMoney, lek } from '../../src/shared/money';
import { buttonClass } from '../../src/shared/ui/button-class';

export type DemoItem = { card: string; category: string; size: string; condition: string; colours: string[]; price: number; city: string; wearer: string; title: string; words: string };
export type DemoData = { items: DemoItem[]; sizes: Record<string, string>; navs: Record<string, string>; synonyms: Synonym[] };

const t = messages.Search, tl = messages.Listing, data = JSON.parse(document.getElementById('data')!.textContent!) as DemoData;
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const fill = (s: string, values: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k]));
const safe = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), money = (n: number) => formatMoney(lek(n), 'sq');
const aside = $('main aside'), form = $<HTMLFormElement>('main aside form'), words = $<HTMLFormElement>('main form[role=search]'), q = $<HTMLInputElement>('#q'), sort = $<HTMLSelectElement>('#sort'), status = $('main [role=status]'), results = $('main [aria-busy]'), open = $<HTMLButtonElement>('main button[data-rac]:not([type=submit])'), nav = $('header > nav');
const options = [...$<HTMLSelectElement>('main aside [name=category]').options].map(o => [o.value, o.text] as const);
const chips = document.createElement('div'); results.before(chips);

const params = (s: Search) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(toQuery(s))) for (const x of [v].flat()) p.append(k, x); return p; };
const address = (s: Search) => { const p = String(params(s)); return location.pathname + (p ? '?' + p : ''); };
const current = () => readSearch(rawQuery(new URLSearchParams(location.search)));

function find(s: Search) {
  const query = searchQuery(s.q, data.synonyms), groups = query?.split(' & ').map(g => g.slice(1, -1).split(' | '));
  const has = (text: string, group: string[]) => text.split(/[^a-z0-9]+/).some(w => group.some(f => (f.endsWith(':*') ? w.startsWith(f.slice(0, -2)) : w === f)));
  const pass = (every: boolean) => data.items.filter(i => (!s.category || i.category === s.category) && (!s.wearer || i.wearer === s.wearer || i.wearer === 'unisex') && (!s.sizes.length || s.sizes.includes(i.size)) && (!s.conditions.length || s.conditions.some(c => c === i.condition))
    && (!s.colours.length || s.colours.some(c => i.colours.includes(c))) && (s.min === null || i.price >= s.min) && (s.max === null || i.price <= s.max) && (!s.city || i.city === s.city) && (!s.q || !!(every ? groups?.every(g => has(i.words, g)) : groups?.some(g => has(i.words, g)))));
  const exact = pass(true), close = !exact.length && (groups?.length ?? 0) > 1, found = close ? pass(false) : exact;
  const rank = (i: DemoItem) => groups?.filter(g => has(i.title, g)).length ?? 0;
  if (s.sort === 'cheapest') found.sort((a, b) => a.price - b.price); else if (s.sort === 'dearest') found.sort((a, b) => b.price - a.price); else if (s.sort === 'relevant') found.sort((a, b) => rank(b) - rank(a));
  return { found, close: close && found.length > 0 };
}
function showChips(s: Search) {
  const without = (patch: Partial<Search>) => address({ ...s, ...patch, page: 1 }), name = options.find(o => o[0] && o[0] === s.category)?.[1];
  const list: [string, string][] = [
    ...(name ? [[name, without({ category: null, sizes: [] })] as [string, string]] : []), ...(s.wearer ? [[tl.wearer[s.wearer], without({ wearer: null })] as [string, string]] : []), ...s.sizes.map((x): [string, string] => [fill(t.sizeChip, { size: x }), without({ sizes: s.sizes.filter(y => y !== x) })]),
    ...s.conditions.map((x): [string, string] => [tl.condition[x], without({ conditions: s.conditions.filter(y => y !== x) })]), ...s.colours.map((x): [string, string] => [tl.colour[x], without({ colours: s.colours.filter(y => y !== x) })]),
    ...(s.min || s.max ? [[s.min && s.max ? fill(t.priceBetween, { min: money(s.min), max: money(s.max) }) : s.min ? fill(t.priceFrom, { min: money(s.min) }) : fill(t.priceTo, { max: money(s.max!) }), without({ min: null, max: null })] as [string, string]] : []),
    ...(s.city ? [[s.city, without({ city: null })] as [string, string]] : [])
  ];
  chips.hidden = !list.length;
  chips.innerHTML = `<ul aria-label="${t.active}" class="flex flex-wrap items-center gap-2">${list.map(([label, href]) => `<li><a href="${safe(href)}" aria-label="${safe(fill(t.removeFilter, { name: label }))}" class="inline-flex min-h-11 items-center gap-2 rounded-control bg-ink px-3.5 text-sm font-medium text-surface">${safe(label)}<span aria-hidden="true">✕</span></a></li>`).join('')}<li><a href="${safe(address(readSearch({ q: s.q, sort: s.sort })))}" class="inline-flex min-h-11 items-center px-2 underline underline-offset-4">${t.clear}</a></li></ul>`;
}
function showForm(s: Search) {
  form.querySelector('[name=size]')?.closest('fieldset')?.remove();
  if (s.category && data.sizes[s.category]) form.firstElementChild!.insertAdjacentHTML('afterend', data.sizes[s.category]!);
  for (const e of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')) {
    if (e instanceof HTMLInputElement && e.type === 'checkbox') e.checked = ({ size: s.sizes, condition: s.conditions, colour: s.colours }[e.name] as string[] | undefined)?.includes(e.value) ?? false;
    else e.value = String({ category: s.category, wearer: s.wearer, city: s.city, min: s.min, max: s.max }[e.name] ?? '');
  }
  q.value = s.q;
  sort.innerHTML = Object.entries(t.sorts).filter(([k]) => k !== 'relevant' || s.q).map(([k, v]) => `<option value="${k}">${v}</option>`).join(''); sort.value = s.sort;
}
function show() {
  const s = current(), { found, close } = find(s), pages = Math.ceil(found.length / PAGE_SIZE), page = Math.min(s.page, Math.max(pages, 1)), filters = countFilters(s);
  status.textContent = close ? (found.length === 1 ? '1 artikull i ngjashëm' : `${found.length} artikuj të ngjashëm`) : found.length === 1 ? '1 artikull' : found.length ? `${found.length} artikuj` : 'Asnjë artikull';
  open.lastElementChild!.textContent = filters ? fill(t.filtersN, { n: filters }) : t.filters;
  nav.innerHTML = data.navs[s.category ?? ''] ?? data.navs['']!;
  document.title = `${s.q ? fill(t.titleFor, { q: s.q }) : t.title} | The Senduk`;
  const step = (n: number, label: string) => `<a href="${safe(address({ ...s, page: n }))}" data-top class="${buttonClass('secondary')}">${label}</a>`;
  results.innerHTML = found.length ? `<div class="grid gap-10">${close ? `<p class="bg-wash px-4 py-3 shadow-sheet">${safe(fill(t.notExact, { q: s.q }))}</p>` : ''}<div class="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">${found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(i => i.card).join('')}</div>${pages > 1 ? `<nav aria-label="${t.pages}" class="flex items-center justify-between gap-4 border-t border-line pt-5"><span class="min-w-28">${page > 1 ? step(page - 1, t.previous) : ''}</span><p class="text-center font-type">${fill(t.pageOf, { page, pages })}</p><span class="min-w-28 text-right">${page < pages ? step(page + 1, t.next) : ''}</span></nav>` : ''}</div>`
    : !s.q && !filters ? `<div class="grid max-w-md justify-items-start gap-3 py-12"><h2 class="text-2xl">${t.emptyShop}</h2><p class="text-muted">${t.emptyShopText}</p><a href="/the-senduk/demo/" class="${buttonClass()}">${t.sell}</a></div>`
    : `<div class="grid justify-items-start gap-4 bg-surface p-5 shadow-sheet sm:p-7"><h2 class="text-2xl">${s.q ? safe(fill(t.emptyFor, { q: s.q })) : t.empty}</h2><p>${filters ? t.emptyFilters : t.emptyWords}</p><a href="${safe(filters ? address(readSearch({ q: s.q })) : location.pathname)}" class="${buttonClass('secondary')}">${filters ? t.clear : t.all}</a></div>`;
  showChips(s);
}
const go = (to: string, form = true) => { if (to !== location.pathname + location.search) history.pushState(null, '', to); show(); if (form) showForm(current()); };
const fromForm = (changed?: string) => { const raw: RawQuery = rawQuery(new FormData(form)), now = current(); if (changed === 'category') delete raw.size; go(address(readSearch({ ...raw, q: now.q, sort: now.sort })), changed === 'category'); };

form.addEventListener('change', e => fromForm((e.target as HTMLInputElement).name));
form.addEventListener('submit', e => { e.preventDefault(); fromForm(); });
words.addEventListener('submit', e => { e.preventDefault(); go(address(readSearch({ ...toQuery(current()), page: undefined, sort: undefined, q: q.value }))); });
sort.addEventListener('change', () => go(address({ ...current(), page: 1, sort: sort.value as Search['sort'] }), false));
$('main').addEventListener('click', e => {
  const a = (e.target as Element).closest('a');
  if (!a || a.pathname !== location.pathname || e.ctrlKey || e.metaKey || e.shiftKey || a.hash) return;
  e.preventDefault(); go(a.pathname + a.search); if ('top' in a.dataset) scrollTo(0, 0);
});
addEventListener('popstate', () => { show(); showForm(current()); });

// On phones the same form opens as a full sheet.
const sheet = document.createElement('dialog');
sheet.className = 'm-0 h-dvh max-h-none w-full max-w-none bg-paper p-0 text-ink backdrop:bg-ink/60 sm:ml-auto sm:max-w-md'; sheet.setAttribute('aria-labelledby', 'sheet-title');
sheet.innerHTML = `<div class="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-4 py-2"><h2 id="sheet-title" class="text-2xl">${t.filters}</h2><button type="button" aria-label="${t.close}" class="grid size-12 cursor-pointer place-items-center text-xl">✕</button></div><div class="px-4 pt-5"></div><div class="sticky bottom-0 mt-6 border-t border-line bg-surface p-4"><button type="button" class="${buttonClass('primary', true)}">${t.show}</button></div>`;
document.body.append(sheet);
const place = form.parentElement!;
open.addEventListener('click', () => { sheet.children[1]!.append(form); sheet.showModal(); });
sheet.addEventListener('close', () => place.append(form));
sheet.querySelectorAll('button').forEach(b => b.addEventListener('click', () => sheet.close()));
matchMedia('(min-width: 1024px)').addEventListener('change', () => sheet.close());
aside.hidden = false; showForm(current()); show();
