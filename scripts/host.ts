/** `pnpm host`: checks the real project named in `.env.hosting` and changes nothing but one test photo, which it removes again.
 *  `pnpm host --apply`: first creates the tables and the private photo bucket. Never adds people or items. Never prints a key. */
import { existsSync, readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { PHOTO_BUCKET, storageClient, supabasePhotos } from '../src/modules/catalog/infrastructure/supabase-photos';
import { parseEnv } from '../src/shared/config/env';
import { asUser, connect } from '../src/shared/db/client';
import { migrateDatabase } from './migrations';

const file = '.env.hosting';
if (!existsSync(file)) throw new Error(`${file} is missing. Copy .env.example and fill it in (docs/HOSTING.md).`);
process.loadEnvFile(file);
const e = parseEnv(process.env), secret = e.SUPABASE_SECRET_KEY, base = e.NEXT_PUBLIC_SUPABASE_URL, key = e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (e.APP_ENV !== 'staging' && e.APP_ENV !== 'production') throw new Error('APP_ENV must be staging or production here.');
if (!secret || !base || !key) throw new Error('This needs AUTH_PROVIDER=supabase and STORAGE_PROVIDER=supabase with their keys.');

let bad = 0;
const say = (ok: boolean, text: string) => { if (!ok) bad++; console.log(`${ok ? 'OK  ' : 'FAIL'}  ${text}`); };
const step = async (name: string, run: () => Promise<void>) => { try { await run(); } catch (x) { const c = (x as { cause?: Error }).cause; say(false, `${name}: ${(c ?? (x as Error)).message}`); } };
const { db, close } = connect(e.DATABASE_URL, 1), storage = storageClient(base, secret);
const one = async <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => (await db.execute<T>(q))[0]!;
const migrated = async () => !!(await one<{ t: string | null }>(sql`select to_regclass('drizzle.__drizzle_migrations')::text as t`)).t;
/** Null when it does not exist. Any other trouble, such as a wrong key, is an error of its own. */
async function photoBucket() {
  const { data, error } = await storage.getBucket(PHOTO_BUCKET);
  if (error && !/not found/i.test(error.message)) throw new Error(`Supabase Storage answered: ${error.message}`);
  return data;
}

if (process.argv.includes('--apply')) {
  const { n } = await one<{ n: number }>(sql`select count(*)::int as n from pg_tables where schemaname = 'public'`);
  if (n && !(await migrated())) { await close(); throw new Error(`This database already holds ${n} tables that are not ours. Use an empty project.`); }
  await migrateDatabase(e.DATABASE_URL);
  const data = await photoBucket();
  if (!data) { const { error } = await storage.createBucket(PHOTO_BUCKET, { public: false, allowedMimeTypes: ['image/webp'], fileSizeLimit: '5MB' }); if (error) throw error; }
  console.log('Tables and photo bucket are in place.\n');
}
await step('Database', async () => {
  if (!(await migrated())) return say(false, 'Database: no tables yet. Run `pnpm host --apply`.');
  const wanted = (JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: unknown[] }).entries.length, { n } = await one<{ n: number }>(sql`select count(*)::int as n from drizzle.__drizzle_migrations`);
  say(n === wanted, `Database: ${n} of ${wanted} migrations`);
  const open = await one<{ n: number }>(sql`select count(*)::int as n from pg_tables t cross join (select rolname from pg_roles where rolname in ('anon', 'authenticated')) r where t.schemaname = 'public' and has_table_privilege(r.rolname, format('public.%I', t.tablename), 'select, insert, update, delete')`);
  say(open.n === 0, `Database: ${open.n} tables open to the public API`);
  const role = await asUser(db, null, async tx => (await tx.execute<{ r: string }>(sql`select current_user::text as r`))[0]!.r);
  say(role === 'senduk_app', 'Database: visitors run under row-level security');
  const c = await one<{ u: number; l: number }>(sql`select (select count(*)::int from users) as u, (select count(*)::int from listings) as l`);
  console.log(`      ${c.u} people, ${c.l} items`);
});
await step('Photos', async () => {
  const data = await photoBucket();
  if (!data) return say(false, 'Photos: no bucket yet. Run `pnpm host --apply`.');
  say(!data.public, 'Photos: the bucket is private');
  const store = supabasePhotos(base, secret), folder = `check/${crypto.randomUUID()}`, bytes = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64');
  await store.put(folder, [{ name: '480.webp', data: bytes }]);
  try {
    say(!!(await store.read(folder, '480.webp'))?.equals(bytes), 'Photos: a test photo is saved and read back');
    const outside = await fetch(`${base}/storage/v1/object/${PHOTO_BUCKET}/${folder}/480.webp`, { headers: { apikey: key } }), open = await fetch(`${base}/storage/v1/object/public/${PHOTO_BUCKET}/${folder}/480.webp`);
    say(!outside.ok && !open.ok, 'Photos: nobody can open it without the app');
  } finally { await store.remove(folder); }
  say((await store.read(folder, '480.webp')) === null, 'Photos: the test photo is gone');
});
await step('Sign-in', async () => {
  const r = await fetch(`${base}/auth/v1/settings`, { headers: { apikey: key } });
  if (!r.ok) return say(false, `Sign-in: Supabase answered ${r.status}. Check the publishable key.`);
  const s = (await r.json()) as { disable_signup?: boolean; mailer_autoconfirm?: boolean; external?: { google?: boolean } };
  say(s.mailer_autoconfirm === false, 'Sign-in: email addresses must be confirmed');
  if (e.GOOGLE_SIGN_IN === 'on') say(!!s.external?.google, 'Sign-in: Google is switched on in Supabase');
  console.log(`      New accounts are ${s.disable_signup ? 'closed' : 'OPEN to anyone'}`);
});
await close();
console.log(bad ? `\n${bad} thing(s) to fix.` : '\nReady.');
process.exitCode = bad ? 1 : 0;
