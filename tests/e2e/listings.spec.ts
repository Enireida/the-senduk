import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import sharp from 'sharp';

const unique = () => Math.random().toString(36).slice(2, 10);
const healthy = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
};
async function join(page: Page, name: string) {
  await page.goto('/regjistrohu');
  await page.getByLabel('Email').fill(`${name}@example.test`); await page.getByLabel('Fjalëkalimi').fill(unique() + unique()); await page.getByRole('button', { name: 'Krijo llogari' }).click();
  await page.getByLabel('Emri i përdoruesit').fill(name); await page.getByLabel('Qyteti').selectOption('Korçë'); await page.getByText('I pranoj kushtet').click(); await page.getByRole('button', { name: 'Ruaj dhe vazhdo' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}
async function verifyPhone(page: Page) {
  const digits = String(1000000 + Math.floor(Math.random() * 8999999));
  await page.goto('/llogaria'); await page.getByLabel('Celulari').fill(`068 ${digits}`); await page.getByRole('button', { name: 'Dërgo kodin' }).click(); await expect(page.getByLabel('Kodi me 6 shifra')).toBeVisible();
  const sms = (await readFile('.local/sms.log', 'utf8')).trim().split('\n').map(l => JSON.parse(l) as { phone: string; text: string }).findLast(m => m.phone === `+35568${digits}`)!;
  await page.getByLabel('Kodi me 6 shifra').fill(/\d{6}/.exec(sms.text)![0]); await page.getByRole('button', { name: 'Konfirmo numrin' }).click(); await expect(page.getByText(/verifiku/)).toBeVisible();
}
/** SHOTS=<folder> keeps pictures of the main screens for design review. */
const shot = async (page: Page, name: string, fullPage = true) => {
  if (!process.env.SHOTS) return;
  const size = page.viewportSize()!;
  for (const width of size.width > 768 ? [768, size.width] : [size.width]) { await page.setViewportSize({ width, height: size.height }); await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png`, fullPage }); }
};
const photo = (drawing: string) => sharp(`public/seed/${drawing}.webp`).withExif({ IFD0: { Make: 'SecretCam' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 19/1 30/1' } }).jpeg().toBuffer();
const guest = async (browser: Browser, page: Page) => (await browser.newContext({ viewport: page.viewportSize(), locale: 'sq-AL' })).newPage();

const makeStaff = (name: string) => execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/staff.ts', name, '.local/e2e.url']);

test('list an item, publish it, have it reported and removed', async ({ page, browser }) => {
  test.setTimeout(75_000);
  const seller = 'shites.' + unique(), other = 'bleres' + unique(), title = `Fustan ${unique()}`;
  await join(page, seller);
  await page.goto('/shit'); await healthy(page); await page.getByRole('button', { name: 'Shto artikull' }).click(); await expect(page).toHaveURL(/\/shit\/[0-9a-f-]{36}$/);
  const editUrl = page.url(), id = editUrl.split('/').pop()!;

  // Photos: the original carries GPS, the stored file must not.
  const files = [{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await photo('gown-0') }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: await photo('gown-3') }];
  await page.locator('input[type=file]').setInputFiles([{ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('jo foto') }]); await expect(page.getByText('Kjo foto nuk hapet.')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(files); await expect(page.getByRole('img', { name: 'Foto 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Bëje kopertinë foton 2' }).click(); await expect(page.getByText('2 foto')).toBeAttached();
  const direct = await page.request.post(`/api/listings/${id}/photos`, { data: files[0]!.buffer, headers: { origin: new URL(editUrl).origin, 'content-type': 'image/jpeg' } }); expect(direct.status()).toBe(200);
  const stored = (await direct.json() as { photos: { path: string }[] }).photos.at(-1)!, bytes = await page.request.get(`/api/photos/${stored.path}?w=1600`);
  const meta = await sharp(await bytes.body()).metadata(); expect(meta.format).toBe('webp'); expect(meta.exif).toBeUndefined();
  expect((await page.request.post(`/api/listings/${id}/photos`, { data: files[0]!.buffer, headers: { origin: 'https://evil.example' } })).status()).toBe(403);

  // A draft saves itself and survives a reload.
  await page.getByLabel('Titulli').fill(title); await page.getByLabel('Kategoria').selectOption({ label: 'Fustane mbrëmjeje' }); await page.getByLabel('Gjoksi').fill('90'); await expect(page.getByText('Drafti u ruajt')).toBeVisible();
  await page.reload(); await expect(page.getByLabel('Titulli')).toHaveValue(title); await expect(page.getByLabel('Gjoksi')).toHaveValue('90'); await expect(page.getByRole('img', { name: 'Foto 3' })).toBeVisible();

  // Publishing says what is missing.
  await page.getByLabel('Përshkrimi').fill('Më shkruaj në 069 123 4567 për detaje.'); await page.getByRole('button', { name: 'Publiko artikullin' }).click();
  await expect(page.getByText('Plotëso fushat e shënuara me të kuqe.')).toBeVisible(); await expect(page.getByText('Hiq numrin, email-in ose lidhjen.')).toBeVisible(); await expect(page.getByText('Për të shitur duhet një numër i verifikuar.')).toBeVisible(); await expect(page.getByText('Zgjidh masën.')).toBeVisible();
  await healthy(page); await shot(page, 'form');

  // Nobody else sees a draft, its photos or its form.
  const visitor = await guest(browser, page);
  expect((await visitor.goto(`/artikulli/${id}`))!.status()).toBe(404); expect((await visitor.request.get(`/api/photos/${stored.path}?w=480`)).status()).toBe(404);
  await visitor.goto(`/shit/${id}`); await expect(visitor).toHaveURL(/\/hyr/);

  const early = await guest(browser, page), earlyName = 'staf' + unique(); await join(early, earlyName); makeStaff(earlyName);
  expect((await early.request.get(`/api/photos/${stored.path}?w=480`)).status()).toBe(404); await early.context().close(); // staff do not see drafts

  await verifyPhone(page); await page.goto(editUrl);
  await page.getByLabel('Masa', { exact: true }).selectOption('M'); await page.getByLabel('Beli').fill('70'); await page.getByLabel('Gjatësia').fill('150'); await page.getByLabel('Vishnje').check(); await page.getByLabel('Përshkrimi').fill('I veshur një herë, në dasmën e motrës.');
  await page.getByLabel(/^I mirë/).check(); await page.getByLabel('Çmimi në lekë').fill('6.500'); await page.getByLabel(/^Mesatare/).check();
  await page.getByRole('button', { name: 'Publiko artikullin' }).click(); await expect(page.getByText('Shto ose shëno një foto ku duket dëmtimi.')).toBeVisible();
  await page.getByLabel('Tregon dëmtim').first().check(); await expect(page.getByLabel('Tregon dëmtim').first()).toBeChecked();
  await page.getByRole('button', { name: 'Publiko artikullin' }).click();
  await expect(page.getByRole('heading', { name: 'Artikulli u publikua' })).toBeVisible(); await expect(page.getByText('90 cm')).toBeVisible(); await healthy(page); await shot(page, 'published'); await page.goto(`/artikulli/${id}`); await shot(page, 'item', false);

  // Another member finds it on the profile and reports it.
  await join(visitor, other); await visitor.goto(`/profili/${seller}`); await healthy(visitor); await shot(visitor, 'profile'); await visitor.getByRole('link', { name: title }).click(); await expect(visitor).toHaveURL(new RegExp(`/artikulli/${id}`)); await expect(visitor.getByRole('heading', { name: title, level: 1 })).toBeVisible(); await expect(visitor.getByText(/6.500.lekë/)).toBeVisible();
  await visitor.getByRole('link', { name: 'English' }).click(); await expect(visitor).toHaveURL(new RegExp(`/en/item/${id}`)); await visitor.getByRole('link', { name: 'Shqip' }).click(); await expect(visitor).toHaveURL(new RegExp(`/artikulli/${id}`));
  expect((await visitor.goto(`/shit/${id}`))!.status()).toBe(404); expect((await visitor.goto('/moderimi'))!.status()).toBe(404);
  await visitor.goto(`/artikulli/${id}`); await visitor.getByText('Raporto artikullin').click(); await visitor.getByLabel('Markë e falsifikuar').check(); await healthy(visitor); await visitor.getByRole('button', { name: 'Dërgo raportin' }).click(); await expect(visitor.getByText('Raporti u dërgua.')).toBeVisible();

  // Staff takes it down; the seller learns why.
  const staff = await guest(browser, page), staffName = 'staf' + unique(); await join(staff, staffName);
  makeStaff(staffName);
  await staff.goto('/moderimi'); await healthy(staff); await shot(staff, 'moderation'); const row = staff.getByRole('listitem').filter({ hasText: title }); await row.getByRole('button', { name: 'Hiqe nga faqja' }).click(); await expect(row.getByRole('button', { name: 'Ktheje te shitësi' })).toBeVisible();
  expect((await staff.request.get(`/api/photos/${stored.path}?w=480`)).status()).toBe(200); await healthy(staff); await shot(staff, 'removed');
  expect((await visitor.goto(`/artikulli/${id}`))!.status()).toBe(404); expect((await visitor.request.get(`/api/photos/${stored.path}?w=480`)).status()).toBe(404);
  await page.goto('/shit'); await expect(page.getByText('E hoqëm nga faqja: markë e falsifikuar.')).toBeVisible(); await healthy(page); await shot(page, 'mine');
  await visitor.context().close(); await staff.context().close();
});

test('delete a draft for good', async ({ page }) => {
  await join(page, 'draft' + unique()); await page.goto('/shit'); await page.getByRole('button', { name: 'Shto artikull' }).click();
  await page.getByLabel('Titulli').fill('Për t’u fshirë'); await expect(page.getByText('Drafti u ruajt')).toBeVisible(); await page.getByRole('link', { name: 'Artikujt e tu' }).click();
  await page.getByText('Fshi draftin').first().click(); await page.getByRole('button', { name: 'Fshi draftin' }).click(); await expect(page.getByRole('heading', { name: 'Nuk ke artikuj ende' })).toBeVisible();
});
