import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { database, give, guest, healthy, join, makeStaff, shot, unique } from './helpers';

const codeFor = async (number: string) => /është (\d{6})/.exec((await readFile('.local/sms.log', 'utf8')).trim().split('\n').map(l => (JSON.parse(l) as { text: string }).text).findLast(t => t.includes(number))!)![1]!;
const fillAddress = async (page: Page, landmark: string) => { await page.getByLabel('Emri dhe mbiemri').fill('Provë Prova'); await page.getByLabel('Celulari').fill(`068 ${1000000 + Math.floor(Math.random() * 8999999)}`); await page.getByLabel('Qyteti').selectOption('Korçë'); await page.getByLabel('Pikë referimi').fill(landmark); };
const status = (page: Page, name: string) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 25_000 });

test('buy, confirm, ship, deliver, finish and settle', async ({ page: buyer, browser }) => {
  test.setTimeout(120_000);
  const sellerName = 'shites' + unique(), staffName = 'staf' + unique(), title = `Fustan ${unique()}`, seller = await guest(browser, buyer), staff = await guest(browser, buyer);
  await join(seller, sellerName); await join(buyer, 'bleres' + unique()); await join(staff, staffName); makeStaff(staffName); const id = await give(sellerName, title, 6500);
  await buyer.goto('/porosite'); await expect(buyer.getByRole('heading', { name: 'Nuk ke blerë ende' })).toBeVisible(); await healthy(buyer); await shot(buyer, 'orders-empty');
  await buyer.goto(`/artikulli/${id}`); await healthy(buyer); await shot(buyer, 'item-buy', false); await buyer.getByRole('link', { name: 'Bli', exact: true }).click(); await expect(buyer.getByRole('heading', { level: 1, name: 'Porosia' })).toBeVisible();
  await buyer.getByRole('button', { name: /^Porosit për/ }).click(); await expect(buyer.getByText('Shkruaj emrin dhe mbiemrin.')).toBeVisible(); await expect(buyer.getByText('Shkruaj rrugën ose një pikë referimi.')).toBeVisible(); await healthy(buyer); await shot(buyer, 'checkout-errors');
  await fillAddress(buyer, 'Pranë parkut'); await shot(buyer, 'checkout'); await buyer.getByRole('button', { name: /^Porosit për 7.175.lekë/ }).click(); await status(buyer, 'Pret konfirmimin'); const url = buyer.url(), number = /Porosia ([A-Z0-9]{8})/.exec(await buyer.locator('main').innerText())![1]!; await healthy(buyer); await shot(buyer, 'order-code');
  await buyer.goto(`/porosit?item=${id}`); await expect(buyer).toHaveURL(url); expect((await seller.goto(url))!.status()).toBe(404); await seller.goto(`/artikulli/${id}`);
  await buyer.getByLabel('Kodi me 6 shifra').fill('12'); await buyer.getByRole('button', { name: 'Konfirmo porosinë' }).click(); await expect(buyer.getByText('Kodi nuk është i saktë.')).toBeVisible();
  await buyer.getByLabel('Kodi me 6 shifra').fill(await codeFor(number)); await buyer.getByRole('button', { name: 'Konfirmo porosinë' }).click(); await status(buyer, 'E konfirmuar');

  await seller.goto('/njoftimet'); await seller.getByRole('link', { name: new RegExp(title) }).click(); await status(seller, 'E konfirmuar'); expect(await seller.locator('main').innerText()).not.toContain('Prova'); await healthy(seller); await shot(seller, 'order-prepare');
  await fillAddress(seller, 'Pranë urës'); await seller.getByRole('button', { name: 'Përgatit dërgesën' }).click(); await status(seller, 'Gati për korrierin'); const parcel = /MOCK-[A-Z0-9]+/.exec(await seller.locator('main').innerText())![0]; await healthy(seller); await shot(seller, 'order-ready');

  expect((await buyer.goto('/operacionet'))!.status()).toBe(404); await buyer.goto(url);
  await staff.goto('/operacionet'); const row = staff.getByRole('listitem').filter({ hasText: parcel }); await row.getByRole('button', { name: 'U mor nga shitësi' }).click(); await expect(row.getByRole('button', { name: 'U dorëzua' })).toBeVisible(); await healthy(staff); await shot(staff, 'operations');
  await row.getByLabel('Para të marra, në lekë').fill('7000'); await row.getByRole('button', { name: 'U dorëzua' }).click(); await expect(row.getByText('Shuma nuk përputhet me porosinë.')).toBeVisible(); await row.getByLabel('Para të marra, në lekë').fill('7175'); await row.getByRole('button', { name: 'U dorëzua' }).click(); await expect(row).toHaveCount(0);

  await buyer.reload(); await status(buyer, 'U dorëzua'); await healthy(buyer); await shot(buyer, 'order-delivered'); await buyer.getByRole('button', { name: 'E mora, është në rregull' }).click(); await status(buyer, 'E përfunduar'); await buyer.waitForTimeout(1200); await healthy(buyer); await shot(buyer, 'order-done');
  await buyer.goto('/porosite'); await expect(buyer.getByRole('link', { name: title })).toBeVisible(); await healthy(buyer); await shot(buyer, 'orders');

  const header = 'tracking_code;collected;paid_to_seller;paid_to_platform\n', send = async (line: string) => { await staff.goto('/operacionet'); await staff.getByLabel('Skedari i korrierit').fill(header + line); await staff.getByRole('button', { name: 'Importo skedarin' }).click(); };
  await send(`${parcel};7175;6400;375`); await expect(staff.getByText('Përputhen: 0. Me ndryshime: 1.')).toBeVisible(); await expect(staff.getByRole('listitem').filter({ hasText: parcel }).getByText('Pjesa e shitësit ndryshon')).toBeVisible(); await healthy(staff); await shot(staff, 'operations-difference');
  await send(`${parcel};7175;6500;375`); await expect(staff.getByText('Përputhen: 1. Me ndryshime: 0.')).toBeVisible();
  await seller.goto(url); await expect(seller.getByText(/Korrieri raportoi se t’i pagoi 6.500.lekë/)).toBeVisible(); await healthy(seller); await shot(seller, 'order-paid');
  await seller.goto('/en/orders?side=selling'); await expect(seller.getByRole('link', { name: title })).toBeVisible(); await healthy(seller); await seller.context().close(); await staff.context().close();
});
test('cancel gives the item back, and an unconfirmed order runs out', async ({ page: buyer, browser, request }) => {
  test.setTimeout(75_000);
  const sellerName = 'shites' + unique(), seller = await guest(browser, buyer); await join(seller, sellerName); await join(buyer, 'bleres' + unique()); const id = await give(sellerName, `Çantë ${unique()}`, 2000);
  await buyer.goto(`/porosit?item=${id}`); await fillAddress(buyer, 'Pranë parkut'); await buyer.getByRole('button', { name: /^Porosit për/ }).click(); await status(buyer, 'Pret konfirmimin'); const visitor = await guest(browser, buyer); await visitor.goto(`/artikulli/${id}`); await expect(visitor.getByText('I rezervuar').first()).toBeVisible();
  await buyer.getByText('Anulo porosinë').click(); await healthy(buyer); await shot(buyer, 'order-cancel'); await buyer.getByRole('button', { name: 'Po, anuloje' }).click(); await status(buyer, 'E anuluar');
  await buyer.goto(`/porosit?item=${id}`); await expect(buyer.getByLabel('Pikë referimi')).toHaveValue('Pranë parkut'); await buyer.getByRole('button', { name: /^Porosit për/ }).click(); await status(buyer, 'Pret konfirmimin');
  await database(sql => sql`update orders set deadline_at = now() - interval '1 minute' where id = ${buyer.url().split('/').pop()!}`); expect((await request.post('/api/worker')).status()).toBe(401);
  await buyer.reload(); await status(buyer, 'Skadoi'); await visitor.reload(); await expect(visitor.getByText('I rezervuar')).toHaveCount(0); await visitor.context().close(); await seller.context().close();
});
