import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Browser, type Page } from '@playwright/test';
import postgres from 'postgres';
import sharp from 'sharp';

export const unique = () => Math.random().toString(36).slice(2, 10);
export const healthy = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
};
export async function join(page: Page, name: string) {
  await page.goto('/regjistrohu');
  await page.getByLabel('Email').fill(`${name}@example.test`); await page.getByLabel('Fjalëkalimi').fill(unique() + unique()); await page.getByRole('button', { name: 'Krijo llogari' }).click();
  await page.getByLabel('Emri i përdoruesit').fill(name); await page.getByLabel('Qyteti').selectOption('Korçë'); await page.getByText('I pranoj kushtet').click(); await page.getByRole('button', { name: 'Ruaj dhe vazhdo' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}
export async function verifyPhone(page: Page) {
  const digits = String(1000000 + Math.floor(Math.random() * 8999999));
  await page.goto('/llogaria'); await page.getByLabel('Celulari').fill(`068 ${digits}`); await page.getByRole('button', { name: 'Dërgo kodin' }).click(); await expect(page.getByLabel('Kodi me 6 shifra')).toBeVisible();
  const sms = (await readFile('.local/sms.log', 'utf8')).trim().split('\n').map(l => JSON.parse(l) as { phone: string; text: string }).findLast(m => m.phone === `+35568${digits}`)!;
  await page.getByLabel('Kodi me 6 shifra').fill(/\d{6}/.exec(sms.text)![0]); await page.getByRole('button', { name: 'Konfirmo numrin' }).click(); await expect(page.getByText(/verifiku/)).toBeVisible();
}
/** SHOTS=<folder> keeps pictures of the main screens for design review. */
export const shot = async (page: Page, name: string, fullPage = true) => {
  if (!process.env.SHOTS) return;
  const size = page.viewportSize()!;
  for (const width of size.width > 768 ? [768, size.width] : [size.width]) { await page.setViewportSize({ width, height: size.height }); await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png`, fullPage }); }
};
export const photo = (drawing: string) => sharp(`public/seed/${drawing}.webp`).withExif({ IFD0: { Make: 'SecretCam' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 19/1 30/1' } }).jpeg().toBuffer();
export const guest = async (browser: Browser, page: Page) => (await browser.newContext({ viewport: page.viewportSize(), locale: 'sq-AL' })).newPage();

export const makeStaff = (name: string) => execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/staff.ts', name, '.local/e2e.url']);
export const database = async <T>(run: (sql: postgres.Sql) => Promise<T>) => { const sql = postgres(readFileSync('.local/e2e.url', 'utf8'), { max: 1 }); try { return await run(sql); } finally { await sql.end(); } };
/** Copies a demo item, photos included, to a new member. Listing through the form has its own test. */
export const give = (username: string, title: string, price: number) => database(async sql => {
  const id = randomUUID(), [from] = await sql`select id from listings where status = 'active' and exists (select 1 from listing_photos p where p.listing_id = listings.id and p.path like '/seed/%') limit 1`;
  await sql`insert into listings select (jsonb_populate_record(l, jsonb_build_object('id', ${id}::text, 'title', ${title}::text, 'price', ${price}::int, 'parcel_size', 'medium', 'seller_id', (select user_id from profiles where username = ${username})))).* from listings l where id = ${from!.id}`;
  await sql`insert into listing_photos select (jsonb_populate_record(p, jsonb_build_object('id', gen_random_uuid(), 'listing_id', ${id}::text))).* from listing_photos p where listing_id = ${from!.id}`;
  return id;
});
