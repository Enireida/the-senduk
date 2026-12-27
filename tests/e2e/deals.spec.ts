import { expect, type Page, test } from '@playwright/test';
import { database, give, guest, healthy, join, shot, unique } from './helpers';

const field = (page: Page) => page.getByLabel('Mesazhi', { exact: true });

test('talk, offer, counter, accept, and block', async ({ page: buyer, browser }) => {
  test.setTimeout(75_000);
  const sellerName = 'shites' + unique(), buyerName = 'bleres' + unique(), title = `Fustan ${unique()}`, seller = await guest(browser, buyer);
  await join(seller, sellerName); await join(buyer, buyerName); const id = await give(sellerName, title, 6500);
  await seller.goto('/mesazhe'); await expect(seller.getByRole('heading', { name: 'Nuk ke biseda ende' })).toBeVisible(); await healthy(seller); await shot(seller, 'inbox-empty');

  const visitor = await guest(browser, buyer); await visitor.goto(`/artikulli/${id}`); await expect(visitor.getByRole('link', { name: 'Hyr për t’i shkruar shitësit' })).toBeVisible(); await visitor.goto('/mesazhe'); await expect(visitor).toHaveURL(/\/hyr/);
  await buyer.goto(`/artikulli/${id}`); await healthy(buyer); await shot(buyer, 'item', false); await buyer.getByRole('button', { name: 'Shkruaji shitësit' }).click(); await buyer.getByRole('button', { name: 'Dërgo mesazhin' }).click(); await expect(buyer.getByText('Shkruaj diçka para se ta dërgosh.')).toBeVisible();
  await buyer.getByLabel('Mesazhi për shitësin').fill('Përshëndetje! Sa e gjatë është?'); await buyer.getByRole('button', { name: 'Dërgo mesazhin' }).click(); await expect(buyer).toHaveURL(/\/mesazhe\/[0-9a-f-]{36}$/); const url = buyer.url();
  expect((await visitor.goto(url))!.url()).toContain('/hyr'); await join(visitor, 'tjeter' + unique()); expect((await visitor.goto(url))!.status()).toBe(404); await visitor.context().close();

  await buyer.goto(`/artikulli/${id}`); await buyer.getByRole('button', { name: 'Bëj ofertë' }).click(); await buyer.getByLabel('Oferta jote në lekë').fill('1.000'); await buyer.getByRole('button', { name: 'Dërgo ofertën' }).click(); await expect(buyer.getByText('Oferta është shumë e ulët.')).toBeVisible();
  await buyer.getByLabel('Oferta jote në lekë').fill('5.000'); await expect(buyer.getByText(/Me tarifën e blerësit: 5.300.lekë/)).toBeVisible(); await healthy(buyer); await shot(buyer, 'offer-form', false); await buyer.getByRole('button', { name: 'Dërgo ofertën' }).click(); await expect(buyer).toHaveURL(url); await expect(buyer.getByText('Pret përgjigje')).toBeVisible();

  await seller.goto('/njoftimet'); await expect(seller.getByText(new RegExp(`${buyerName} ofroi 5.000.lekë`))).toBeVisible(); await expect(seller.getByText('Ka të reja').first()).toBeAttached(); await healthy(seller); await shot(seller, 'notifications');
  await seller.goto('/mesazhe'); await expect(seller.getByText('2 të reja')).toBeVisible(); await healthy(seller); await shot(seller, 'inbox'); await seller.getByRole('link', { name: buyerName }).click(); await expect(seller).toHaveURL(url);
  await expect(seller.getByText('Ka të reja')).toHaveCount(0); // seen here means seen everywhere
  await seller.getByRole('button', { name: 'Bëj kundërofertë' }).click(); await seller.getByLabel('Kundëroferta në lekë').fill('5800'); await healthy(seller); await shot(seller, 'counter'); await seller.getByRole('button', { name: 'Dërgo kundërofertën' }).click(); await expect(seller.getByText('U kundërpërgjigj')).toBeVisible();
  await field(seller).fill('Është 150 cm. Më merr në 069 123 4567'); await seller.getByRole('button', { name: 'Dërgo', exact: true }).click(); await expect(field(seller)).toHaveValue('');

  // The buyer's page finds the answer by itself.
  await expect(buyer.getByText('Ky mesazh ka numër, email ose lidhje.')).toBeVisible({ timeout: 15_000 }); await healthy(buyer); await shot(buyer, 'conversation'); await shot(buyer, 'conversation-end', false);
  await buyer.getByRole('button', { name: 'Pranoje' }).click(); await expect(buyer.getByText('E pranuar')).toBeVisible(); await expect(buyer.getByRole('link', { name: 'Porosite me këtë çmim' })).toBeVisible(); await healthy(buyer);

  await seller.reload(); await seller.getByText(`Blloko ${buyerName}`).click(); await seller.getByRole('button', { name: 'Bllokoje' }).click(); await expect(seller.getByText('E ke bllokuar këtë person.')).toBeVisible(); await healthy(seller); await shot(seller, 'blocked');
  await field(buyer).fill('Kur e merr?'); await buyer.getByRole('button', { name: 'Dërgo', exact: true }).click().catch(() => {}); await expect(buyer.getByText('Në këtë bisedë nuk mund të shkruhet më.')).toBeVisible({ timeout: 15_000 }); await expect(field(buyer)).toHaveCount(0);
  await buyer.goto(`/artikulli/${id}`); await expect(buyer.getByText('Me këtë person nuk mund të shkruhesh.')).toBeVisible(); await expect(buyer.getByRole('button', { name: 'Bëj ofertë' })).toHaveCount(0);
  await seller.getByRole('button', { name: `Zhblloko ${buyerName}` }).click(); await expect(field(seller)).toBeVisible(); await seller.context().close();
});
test('bundle offer that expires', async ({ page: buyer, browser }) => {
  test.setTimeout(60_000);
  const sellerName = 'shites' + unique(), seller = await guest(browser, buyer), names = [`Këpucë ${unique()}`, `Çantë ${unique()}`, `Shall ${unique()}`];
  await join(seller, sellerName); await join(buyer, 'bleres' + unique()); const [first] = [await give(sellerName, names[0]!, 3000), await give(sellerName, names[1]!, 2000), await give(sellerName, names[2]!, 1000)];
  await buyer.goto(`/artikulli/${first}`); await buyer.getByRole('button', { name: 'Shto te paketa' }).click(); await buyer.getByRole('link', { name: 'Shiko paketën' }).click(); await expect(buyer.getByText('Shto edhe një artikull për të bërë ofertë.')).toBeVisible();
  await buyer.getByRole('button', { name: `Shto ${names[1]} te paketa` }).click(); await expect(buyer.getByText(/Gjithsej: 5.000.lekë/)).toBeVisible(); await healthy(buyer); await shot(buyer, 'bundle');
  await buyer.getByLabel('Oferta jote në lekë').fill('4000'); await buyer.getByRole('button', { name: 'Dërgo ofertën' }).click(); await expect(buyer.getByText('Oferta jote, 2 artikuj')).toBeVisible(); const url = buyer.url();
  await seller.goto(url, { waitUntil: 'networkidle' }); await expect(seller.getByRole('button', { name: 'Pranoje' })).toBeVisible(); // opening marks the message as read, which also refreshes the page
  // A tab in the background does not refresh itself. The seller presses a button that is out of date.
  await seller.evaluate(() => Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }));
  await database(sql => sql`update offers set expires_at = now() - interval '1 minute' where id in (select offer_id from messages where conversation_id = ${url.split('/').pop()!})`);
  await seller.getByRole('button', { name: 'Pranoje' }).click(); await expect(seller.getByText('Skadoi')).toBeVisible(); await expect(seller.getByRole('button', { name: 'Pranoje' })).toHaveCount(0);
  await buyer.goto('/njoftimet'); await expect(buyer.getByText(/Oferta jote prej 4.000.lekë .* skadoi/)).toBeVisible(); await buyer.getByRole('button', { name: 'Shëno të gjitha si të lexuara' }).click(); await expect(buyer.getByRole('button', { name: 'Shëno të gjitha si të lexuara' })).toHaveCount(0); await expect(buyer.getByText('Ka të reja')).toHaveCount(0);
  await seller.goto('/en/notifications'); await healthy(seller); await seller.context().close();
});
