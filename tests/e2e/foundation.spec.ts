import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { join, unique } from './helpers';
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test('sign up, register, verify phone, edit profile, sign out, sign in', async ({ page }, info) => {
  const name = 'prove' + unique(), email = `${name}@example.test`, password = unique() + unique();
  await page.goto('/regjistrohu');
  await page.getByLabel('Email').fill('jo-email'); await page.getByRole('button', { name: 'Krijo llogari' }).click();
  await expect(page.getByText('Shkruaj një email të saktë.')).toBeVisible();
  await page.getByLabel('Email').fill(email); await page.getByLabel('Fjalëkalimi').fill(password); await page.getByRole('button', { name: 'Krijo llogari' }).click();
  await expect(page).toHaveURL(/mire-se-erdhe/);
  await page.getByLabel('Emri i përdoruesit').fill('elira'); await page.getByLabel('Qyteti').selectOption('Korçë'); await page.getByText('I pranoj kushtet').click(); await page.getByRole('button', { name: 'Ruaj dhe vazhdo' }).click();
  await expect(page.getByText('Ky emër është zënë.')).toBeVisible();
  await page.getByLabel('Emri i përdoruesit').fill(name); await page.getByRole('button', { name: 'Ruaj dhe vazhdo' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  const digits = (info.project.name === 'phone' ? '1' : '2') + String(Date.now()).slice(-6), phone = `+35567${digits}`;
  await page.getByLabel('Celulari').fill(`067 ${digits}`); await page.getByRole('button', { name: 'Dërgo kodin' }).click();
  await expect(page.getByLabel('Kodi me 6 shifra')).toBeVisible();
  const sms = (await readFile('.local/sms.log', 'utf8')).trim().split('\n').map(l => JSON.parse(l) as { phone: string; text: string }).findLast(m => m.phone === phone)!;
  await page.getByLabel('Kodi me 6 shifra').fill(/\d{6}/.exec(sms.text)![0]); await page.getByRole('button', { name: 'Konfirmo numrin' }).click();
  await expect(page.getByText(/verifiku/)).toBeVisible();
  await page.getByLabel('Për ty').fill('Provë'); await page.getByRole('button', { name: 'Ruaj ndryshimet' }).click(); await expect(page.getByText('Ndryshimet u ruajtën')).toBeVisible();
  await page.reload(); await expect(page.getByLabel('Për ty')).toHaveValue('Provë');
  await page.getByRole('button', { name: 'Dil' }).click(); await expect(page).toHaveURL(/\/$/);
  await page.goto('/llogaria'); await expect(page).toHaveURL(/\/hyr/);
  await page.getByLabel('Email').fill(email); await page.getByLabel('Fjalëkalimi').fill('gabim-gabim'); await page.getByRole('button', { name: 'Hyr', exact: true }).click(); await expect(page.getByText('nuk është i saktë')).toBeVisible();
  await page.getByLabel('Fjalëkalimi').fill(password); await page.getByRole('button', { name: 'Hyr', exact: true }).click(); await expect(page.getByRole('heading', { name })).toBeVisible();
});
test('forgotten password: one link, once, and the old password stops working', async ({ page }) => {
  const name = 'harroj' + unique(), email = `${name}@example.test`, next = unique() + unique(); await join(page, name);
  const other = await page.context().browser()!.newContext(), guest = await other.newPage(), links = async () => (await readFile('.local/mail.log', 'utf8').catch(() => '')).split('\n').filter(l => l.includes(`"${email}"`)).map(l => (JSON.parse(l) as { link: string }).link);
  await guest.goto('/hyr'); await guest.getByRole('link', { name: 'Harrova fjalëkalimin' }).click(); await expect(guest).toHaveURL(/harrova/); await guest.getByLabel('Email').fill('nuk.ekziston.' + email); await guest.getByRole('button', { name: 'Dërgo lidhjen' }).click(); await expect(guest.getByText('Nëse ky email ka llogari')).toBeVisible();
  await guest.reload(); await guest.getByLabel('Email').fill(email); await guest.getByRole('button', { name: 'Dërgo lidhjen' }).click(); await expect(guest.getByText('Nëse ky email ka llogari')).toBeVisible();
  const [link] = await links(); await guest.goto(link!); await guest.getByLabel('Fjalëkalimi i ri').fill('shkurt'); await guest.getByRole('button', { name: 'Ruaj fjalëkalimin' }).click(); await expect(guest.getByText('të paktën 8 shenja.').last()).toBeVisible();
  await guest.getByLabel('Fjalëkalimi i ri').fill(next); await guest.getByRole('button', { name: 'Ruaj fjalëkalimin' }).click(); await expect(guest.getByRole('heading', { name })).toBeVisible();
  await page.goto('/llogaria'); await expect(page).toHaveURL(/\/hyr/); // signed out elsewhere
  await page.goto(link!); await page.getByLabel('Fjalëkalimi i ri').fill(next); await page.getByRole('button', { name: 'Ruaj fjalëkalimin' }).click(); await expect(page.getByText('Kjo lidhje nuk vlen më. Kërko një të re.')).toBeVisible();
  await page.goto('/hyr'); await page.getByLabel('Email').fill(email); await page.getByLabel('Fjalëkalimi').fill(next); await page.getByRole('button', { name: 'Hyr', exact: true }).click(); await expect(page.getByRole('heading', { name })).toBeVisible();
  await other.close();
});
test('the terms can be read before accepting them', async ({ page }) => { await page.goto('/kushtet'); await expect(page.getByText('DRAFT: duhet parë nga një avokat shqiptar.')).toBeVisible(); await expect(page.getByText(/50.lekë plus 5%/)).toBeVisible(); });
test('language switch keeps the page', async ({ page }) => {
  await page.goto('/hyr'); await expect(page.locator('html')).toHaveAttribute('lang', 'sq');
  await page.getByRole('link', { name: 'English' }).click(); await expect(page).toHaveURL(/\/en\/sign-in/); await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
test('unknown pages return 404 with a way back', async ({ page }) => { expect((await page.goto('/nuk-ekziston'))!.status()).toBe(404); await expect(page.getByRole('heading', { name: 'Kjo faqe nuk ekziston' })).toBeVisible(); });
for (const path of ['/', '/hyr', '/regjistrohu', '/harrova-fjalekalimin', '/shit', '/si-funksionon', '/kushtet', '/en/privacy', '/design', '/en']) for (const colorScheme of ['light', 'dark'] as const)
  test(`${path} is accessible and fits the screen (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' }); await page.goto(path); await noOverflow(page);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
  });
