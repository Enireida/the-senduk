import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const healthy = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
};
/** SHOTS=<folder> keeps pictures for design review. */
const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return;
  const size = page.viewportSize()!;
  for (const width of size.width > 768 ? [768, size.width] : [size.width]) { await page.setViewportSize({ width, height: size.height }); await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png` }); }
};
const count = (page: Page) => page.getByRole('status').filter({ hasText: /artik/ }).first();
const cards = (page: Page) => page.getByRole('article');

test('search by words, filter, reload, go back, change language', async ({ page }) => {
  const phone = page.viewportSize()!.width < 1024;
  await page.goto('/kerko'); await expect(count(page)).toBeVisible(); await healthy(page); await shot(page, 'all');
  const box = page.getByRole('searchbox'); await box.fill('fustane'); await box.press('Enter');
  await expect(page).toHaveURL(/q=fustane/); await expect(cards(page).first()).toContainText(/fustan/i); const all = await count(page).textContent();

  if (phone) { // the sheet waits for its button
    await page.getByRole('button', { name: 'Filtrat' }).click(); const sheet = page.getByRole('dialog', { name: 'Filtrat' });
    await sheet.getByLabel('Kategoria').selectOption({ label: 'Fustane mbrëmjeje' }); await sheet.getByLabel('M', { exact: true }).check(); await sheet.getByLabel('Deri në').fill('9000'); await healthy(page); await shot(page, 'sheet');
    expect(page.url()).not.toContain('category'); await sheet.getByRole('button', { name: 'Shfaq artikujt' }).click(); await expect(sheet).toBeHidden();
  } else { // the side column answers every change
    const side = page.getByRole('complementary', { name: 'Filtrat' });
    await side.getByLabel('Kategoria').selectOption({ label: 'Fustane mbrëmjeje' }); await side.getByLabel('M', { exact: true }).check(); await expect(page).toHaveURL(/size=M/); await expect(side.getByLabel('M', { exact: true })).toBeFocused(); await side.getByLabel('Deri në').fill('9000');
  }
  await expect(page).toHaveURL(/max=9000/); await expect(page).toHaveURL(/q=fustane/); await expect(page).toHaveURL(/category=gowns/); await expect(page).toHaveURL(/size=M/);
  const chips = page.getByRole('list', { name: 'Filtrat e zgjedhur' }); await expect(chips.getByRole('link', { name: 'Hiq filtrin: Masa M' })).toBeVisible();
  await expect(count(page)).not.toHaveText(all!); const filtered = await count(page).textContent(); await healthy(page); await shot(page, 'filtered');
  for (const text of await cards(page).allTextContents()) { expect(text).toMatch(/[^X]M$/); expect(Number(/([\d\s\u00a0\u202f]+)\slekë/.exec(text)![1]!.replace(/\D/g, ''))).toBeLessThanOrEqual(9000); }

  await page.reload(); await expect(count(page)).toHaveText(filtered!); await expect(box).toHaveValue('fustane');
  if (!phone) { await expect(page.getByLabel('M', { exact: true })).toBeChecked(); await expect(page.getByRole('textbox', { name: 'Deri në' })).toHaveValue('9000'); }
  await page.getByRole('link', { name: 'English' }).click(); await expect(page).toHaveURL(/\/en\/search\?.*q=fustane.*size=M.*max=9000/); await page.getByRole('link', { name: 'Shqip' }).click(); await expect(page).toHaveURL(/\/kerko\?.*size=M/); await expect(count(page)).toHaveText(filtered!);

  await page.getByLabel('Renditja').selectOption({ label: 'Çmimi: nga i ulëti' }); await expect(page).toHaveURL(/sort=cheapest/);
  await chips.getByRole('link', { name: 'Hiq filtrin: Masa M' }).click(); await expect(page).not.toHaveURL(/size=M/); if (!phone) await expect(page.getByLabel('M', { exact: true })).not.toBeChecked();
  await page.goBack(); await expect(page).toHaveURL(/size=M/); if (!phone) await expect(page.getByLabel('M', { exact: true })).toBeChecked();
  await page.getByRole('link', { name: 'Hiqi filtrat' }).click(); await expect(count(page)).toHaveText(all!);
});
test('typing mistakes, no results, pages and strange addresses', async ({ page }) => {
  await page.goto('/kerko?q=fustn'); await expect(page.getByText('Nuk gjetëm "fustn" fiks.')).toBeVisible(); await expect(cards(page).first()).toBeVisible();
  await page.goto('/kerko?q=televizor'); await expect(page.getByRole('heading', { name: 'Asgjë për "televizor"' })).toBeVisible(); await healthy(page); await shot(page, 'empty'); await page.getByRole('link', { name: 'Shiko të gjithë artikujt' }).click(); await expect(cards(page).first()).toBeVisible();
  const first = await cards(page).allTextContents(); await page.getByRole('link', { name: 'Më tej' }).click(); await expect(page).toHaveURL(/page=2/); await expect(page.getByText('Faqja 2 nga')).toBeVisible(); expect(await cards(page).allTextContents()).not.toEqual(first);
  await page.goto('/kerko?page=99'); await expect(page.getByRole('heading', { name: 'Këtu mbarojnë artikujt' })).toBeVisible();
  expect((await page.goto(`/kerko?q=${encodeURIComponent("'); drop <b>&|!:*")}&category=x'y&min=-1&sort=zzz&page=0&size=a&size=b`))!.status()).toBe(200);
  for (const colorScheme of ['dark'] as const) { await page.emulateMedia({ colorScheme }); await page.goto('/kerko?category=gowns&colour=red&min=1000'); await healthy(page); }
});
test('items for women and for men', async ({ page }) => {
  await page.goto('/kerko?category=suits'); const suits = await count(page).textContent(); await page.goto('/kerko?category=suits&wearer=men'); await expect(count(page)).toHaveText(suits!);
  await page.getByRole('link', { name: 'Hiq filtrin: Burra' }).click(); await expect(page).not.toHaveURL(/wearer/);
  await page.goto('/kerko?category=suits&wearer=women'); await expect(page.getByRole('heading', { name: 'Asnjë artikull me këto filtra' })).toBeVisible();
});
