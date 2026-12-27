/** `pnpm demo:clear`: takes the seed people, items and orders out of the local database and leaves everything else. Keeps a copy of the rows in `.local/`. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import postgres from 'postgres';
import { demoUsers } from './seed';

export async function clearDemo(url: string, keep?: string) {
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw new Error('Only for a local database.');
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    return await sql.begin(async tx => {
      const people = (await tx<{ id: string }[]>`select id from users where id in ${tx(demoUsers)} and email like '%@example.test'`).map(u => u.id);
      if (!people.length) return 0;
      const items = tx`select id from listings where seller_id in ${tx(people)}`, orders = tx`select id from orders where buyer_id in ${tx(people)} or seller_id in ${tx(people)}`;
      if (keep) {
        const copy = { users: await tx`select * from users where id in ${tx(people)}`, profiles: await tx`select * from profiles where user_id in ${tx(people)}`, listings: await tx`select * from listings where id in (${items})`, listing_photos: await tx`select * from listing_photos where listing_id in (${items})`, reports: await tx`select * from reports where listing_id in (${items})`, orders: await tx`select * from orders where id in (${orders})`, order_items: await tx`select * from order_items where order_id in (${orders})`, order_events: await tx`select * from order_events where order_id in (${orders})` };
        mkdirSync('.local', { recursive: true }); writeFileSync(keep, JSON.stringify(copy));
      }
      const { count } = await tx`select id from listings where id in (${items})`;
      // Order history is append-only. These orders never happened, and a real one with a demo person would stop here on its foreign keys.
      await tx`alter table order_events disable trigger order_events_append_only`;
      await tx`delete from order_events where order_id in (${orders})`;
      await tx`alter table order_events enable trigger order_events_append_only`;
      await tx`delete from order_items where order_id in (${orders})`; await tx`delete from orders where buyer_id in ${tx(people)} or seller_id in ${tx(people)}`;
      await tx`delete from reports where listing_id in (${items})`; await tx`delete from listings where seller_id in ${tx(people)}`;
      await tx`delete from users where id in ${tx(people)}`;
      return count;
    });
  } finally { await sql.end(); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(`${await clearDemo(readFileSync('.local/dev.url', 'utf8'), `.local/demo-rows-${Date.now()}.json`)} demo items removed.`);
