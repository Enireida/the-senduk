/**
 * `pnpm demo`: copies the public pages of the clean test site (`pnpm start:test --empty`, port 3100) into `.local/demo-site`
 * as plain files for GitHub Pages. Shows whatever that site holds: nothing with `--empty`, seed items without it. Accounts, selling, messages and orders need the server, so their links lead to one page that says so.
 */
import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildSync } from 'esbuild';
import postgres from 'postgres';
import sharp from 'sharp';
import { fold } from '../../src/modules/search/domain/words';
import { buttonClass } from '../../src/shared/ui/button-class';
import type { DemoData, DemoItem } from './search';

const FROM = 'http://localhost:3100', BASE = '/the-senduk', OUT = '.local/demo-site', DEMO = `${BASE}/demo/`;
const text = {
  strip: 'Faqja po përgatitet. Ende nuk blihet dhe nuk shitet këtu.',
  title: 'Po përgatitemi', body: 'Llogaritë, shitja, mesazhet dhe porositë nuk punojnë ende këtu.', back: 'Kthehu te kreu',
  lost: 'Kjo faqe nuk ekziston'
};
const info = ['/si-funksionon', '/kushtet', '/privatesia'];
let visitor = 0;
async function get(path: string) {
  const r = await fetch(FROM + path, { headers: { 'x-forwarded-for': `10.9.${Math.floor(visitor / 200)}.${(visitor++ % 200) + 1}` } });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.text();
}
/** Puts late parts of a streamed page where the browser would have moved them. */
function settle(html: string) {
  for (const [whole, n, late] of html.matchAll(/<div hidden id="S:(\w+)">([\s\S]*?)<\/div>(?=<script)/g))
    html = html.replace(whole!, '').replace(new RegExp(`<!--\\$\\?--><template id="B:${n}"></template>[\\s\\S]*?<!--/\\$-->`), () => late!);
  return html;
}
function link(href: string) {
  const path = href.replaceAll('&amp;', '&');
  if (path.startsWith('#')) return href;
  const [route = '', query] = path.split('?');
  if (route === '/') return `${BASE}/`;
  if (info.includes(route)) return `${BASE}${route}/`;
  if (route === '/kerko' || /^\/(artikulli|profili)\/[^/]+$/.test(route)) return `${BASE}${route}/${query ? '?' + query.replaceAll('&', '&amp;') : ''}`;
  return DEMO;
}
const picture = (src: string, small = false) => `${BASE}${small ? src.replace('.webp', '-450.webp') : src}`;
function clean(html: string) {
  html = settle(html)
    .replace(/<script[\s\S]*?<\/script>/g, '').replace(/<link rel="preload"[^>]*>/g, '').replace(/<a hrefLang=[\s\S]*?<\/a>/g, '').replace(/<meta name="robots"[^>]*>/g, '')
    .replace(/<img[^>]*>/g, tag => {
      const src = decodeURIComponent(/ src="\/_next\/image\?url=([^&"]+)/.exec(tag)?.[1] ?? '');
      return src ? tag.replace(/ srcSet="[^"]*"/, ` srcset="${picture(src, true)} 450w, ${picture(src)} ${/ width="(\d+)"/.exec(tag)?.[1] ?? 900}w"`).replace(/ src="[^"]*"/, ` src="${picture(src)}"`) : tag;
    })
    .replace(/ (src|srcSet)="(\/ui\/[^"]+)"/g, (_, name: string, src: string) => ` ${name}="${BASE}${src}"`)
    .replace(/<link rel="stylesheet"[^>]*>/g, `<link rel="stylesheet" href="${BASE}/assets/css/site.css">`).replace(/<link rel="icon"[^>]*>/g, `<link rel="icon" href="${BASE}/icon.svg" type="image/svg+xml">`)
    .replace(/(<a [^>]*?)href="([^"]*)"/g, (_, start: string, href: string) => `${start}href="${link(href)}"`).replace(/ action="\/kerko"/g, ` action="${BASE}/kerko/"`)
    .replace('</head>', '<meta name="robots" content="noindex"></head>')
    .replace(/<body([^>]*)>/, `<body$1><p style="background:var(--cream);color:var(--ink);text-align:center;padding:.5rem 1rem;font-size:.875rem">${text.strip}</p>`);
  const left = /(?:href|src|srcset|action)="(\/(?!the-senduk\/)[^"]*)"|localhost|_next|<template id="B:/i.exec(html);
  if (left) throw new Error('Not rewritten: ' + html.slice(left.index, left.index + 120));
  return html;
}
const save = (path: string, body: string | Buffer) => { const file = join(OUT, path); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, body); };
const main = (html: string, body: string, title: string) => html.replace(/(<main[^>]*>)[\s\S]*?<\/main>/, (_, tag: string) => `${tag}${body}</main>`).replace(/<title>[^<]*/, `<title>${title} | The Senduk`);

rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
// Look: one style sheet with its fonts, and the pictures in two sizes.
const home = await get('/'), sheet = /<link rel="stylesheet" href="\/_next\/([^"]+)"/.exec(home)![1]!, css = readFileSync(join('.next', sheet), 'utf8');
save('assets/css/site.css', css.replace(/url\((["']?)\/ui\//g, `url($1${BASE}/ui/`));
for (const [, font] of css.matchAll(/url\(["']?\.\.\/media\/([^)"']+)/g)) { mkdirSync(join(OUT, 'assets/media'), { recursive: true }); copyFileSync(join('.next/static/media', font!), join(OUT, 'assets/media', font!)); }
for (const dir of ['ui', 'seed', 'categories']) {
  cpSync(`public/${dir}`, join(OUT, dir), { recursive: true });
  await Promise.all(readdirSync(`public/${dir}`).filter(f => f.endsWith('.webp')).map(f => sharp(`public/${dir}/${f}`).resize({ width: 450 }).webp({ quality: 76 }).toFile(join(OUT, dir, f.replace('.webp', '-450.webp')))));
}
copyFileSync('src/app/icon.svg', join(OUT, 'icon.svg'));

// What is on sale, and what search reads.
const sql = postgres(readFileSync('.local/e2e.url', 'utf8'), { max: 1 });
const rows = await sql`select l.id, l.title, c.slug, c.name_sq, c.name_en, coalesce(z.label, '') as size, l.condition, l.colours, l.price, l.city, l.wearer, coalesce(l.material, '') as material, l.description, p.username
  from listings l join categories c on c.id = l.category_id left join sizes z on z.id = l.size_id join profiles p on p.user_id = l.seller_id where l.status = 'active' order by l.published_at desc, l.id`;
const others = await sql`select id from listings where status in ('reserved', 'sold')`; // still have a page, are not in search
const sellers = await sql`select username from profiles`, categories = await sql<{ slug: string }[]>`select slug from categories`, synonyms = await sql<{ word: string; group: string }[]>`select word, "group" from search_synonyms`;
await sql.end();

if (!rows.length) rmSync(join(OUT, 'seed'), { recursive: true });
const cards = new Map<string, string>(), searchPage = await get('/kerko');
for (let page = 1; cards.size < rows.length; page++) {
  const before = cards.size;
  for (const [card] of clean(page === 1 ? searchPage : await get(`/kerko?page=${page}`)).matchAll(/<article[\s\S]*?<\/article>/g)) cards.set(/artikulli\/([\w-]+)/.exec(card)![1]!, card);
  if (cards.size === before) throw new Error(`Only ${before} of ${rows.length} items found`);
}
const items: DemoItem[] = rows.map(r => ({
  card: cards.get(r.id)!, category: r.slug, size: r.size, condition: r.condition, colours: r.colours, price: r.price, city: r.city, wearer: r.wearer,
  title: fold(r.title), words: fold([r.title, r.name_sq, r.name_en, r.material, r.colours.join(' '), r.size, r.city, r.description].join(' '))
}));
const slugs = categories.map(c => c.slug), sizes: DemoData['sizes'] = {}, navs: DemoData['navs'] = {};
const nav = (html: string) => /<nav aria-label="Kategoritë"[^>]*>([\s\S]*?)<\/nav>/.exec(html)![1]!;
for (const slug of slugs) {
  const html = clean(await get(`/kerko?category=${slug}`));
  sizes[slug] = [.../<aside[\s\S]*?<\/aside>/.exec(html)![0].matchAll(/<fieldset[\s\S]*?<\/fieldset>/g)].map(m => m[0]).find(f => f.includes('name="size"')) ?? ''; navs[slug] = nav(html);
}
const plain = clean(searchPage), data: DemoData = { items, sizes, navs: { ...navs, '': nav(plain) }, synonyms: synonyms.map(s => ({ word: s.word, group: s.group })) };
save('assets/search.js', buildSync({ entryPoints: ['scripts/demo/search.ts'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8' }).outputFiles[0]!.contents as Buffer);
save('kerko/index.html', plain.replace('</body>', () => `<script type="application/json" id="data">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script><script src="${BASE}/assets/search.js"></script></body>`));

save('index.html', clean(home));
const pages = [...info, ...[...rows, ...others].map(r => `/artikulli/${r.id}`), ...sellers.map(s => `/profili/${s.username}`)];
for (let i = 0; i < pages.length; i += 6) await Promise.all(pages.slice(i, i + 6).map(async p => save(`${p}/index.html`, clean(await get(p)))));
const note = (title: string) => `<div class="mx-auto max-w-md pt-6"><div class="grid gap-5 bg-surface p-5 shadow-sheet sm:p-7"><h1 class="text-4xl">${title}</h1><p>${text.body}</p><a href="${BASE}/" class="${buttonClass('primary', true)}">${text.back}</a></div></div>`, shell = clean(home);
save('demo/index.html', main(shell, note(text.title), text.title)); save('404.html', main(shell, note(text.lost), text.lost)); save('.nojekyll', '');
console.log(`${pages.length + 4} pages, ${items.length} items in ${OUT}`);
