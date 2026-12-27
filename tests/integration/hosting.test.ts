import { mkdtempSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { supabasePhotos } from '@/modules/catalog/infrastructure/supabase-photos';
import { asUser, connect } from '@/shared/db/client';
import { freePort, migrateDatabase, startPostgres } from '../../scripts/pg';
import { codeOf } from './helpers';

/** A hosted database differs from ours: the owner is no superuser, and an outside API has rights by default. */
describe('migrations on a hosted database', () => {
  let stop: () => Promise<void>, url = '';
  beforeAll(async () => {
    const pg = await startPostgres(mkdtempSync(join(tmpdir(), 'senduk-host-')), await freePort(), false), root = connect(pg.url, 1);
    stop = pg.stop;
    for (const q of ['create role host_owner login password \'local-only\' createrole createdb bypassrls', 'create role anon nologin', 'create role authenticated nologin', 'create database hosted owner host_owner']) await root.db.execute(sql.raw(q));
    await root.close();
    url = pg.url.replace('postgres:local-only', 'host_owner:local-only').replace(/\/senduk$/, '/hosted');
    const owner = connect(url, 1);
    for (const what of ['tables', 'functions', 'sequences']) await owner.db.execute(sql.raw(`alter default privileges in schema public grant all on ${what} to anon, authenticated`));
    await owner.close();
    await migrateDatabase(url);
  });
  afterAll(() => stop());
  it('leaves nothing open to the outside API, and every table under row-level security', async () => {
    const { db, close } = connect(url, 1);
    expect(await db.execute(sql`select t.tablename, r.rolname from pg_tables t cross join (values ('anon'), ('authenticated')) r(rolname) where t.schemaname = 'public' and has_table_privilege(r.rolname, format('public.%I', t.tablename), 'select, insert, update, delete, truncate')`)).toHaveLength(0);
    expect(await db.execute(sql`select tablename from pg_tables where schemaname = 'public' and not rowsecurity`)).toHaveLength(0);
    expect(await db.execute(sql`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and p.prorettype <> 'trigger'::regtype and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`)).toHaveLength(0);
    await close();
  });
  it('runs visitors as the limited role and starts with no people or items', async () => {
    const { db, close } = connect(url, 1);
    expect((await asUser(db, null, tx => tx.execute(sql`select current_user::text as r`)))[0]).toEqual({ r: 'senduk_app' });
    expect(await codeOf(asUser(db, null, tx => tx.execute(sql`delete from listings`)))).toBe('42501');
    expect((await db.execute(sql`select (select count(*)::int from users) as u, (select count(*)::int from listings) as l, (select count(*) > 0 from categories) as c`))[0]).toEqual({ u: 0, l: 0, c: true });
    await close();
  });
});

/** A stand-in for the storage service. It shows what we send; only `pnpm host` shows that Supabase agrees. */
describe('hosted photos', () => {
  const files = new Map<string, Buffer>(), keys = new Set<string | undefined>();
  let server: Server, store: ReturnType<typeof supabasePhotos>, down = false, refuse = '';
  beforeAll(async () => {
    server = createServer(async (q, r) => {
      const chunks: Buffer[] = []; for await (const c of q) chunks.push(c as Buffer);
      const body = Buffer.concat(chunks), path = q.url!.replace('/storage/v1/object/', ''), send = (status: number, data: object) => { r.writeHead(status, { 'content-type': 'application/json' }); r.end(JSON.stringify(data)); };
      keys.add(q.headers.apikey as string);
      if (down) return send(500, { statusCode: '500', error: 'Internal', message: 'down' });
      if (path === 'list/photos') { const { prefix } = JSON.parse(body.toString()) as { prefix: string }; return send(200, [...files.keys()].filter(f => f.startsWith(`photos/${prefix}/`)).map(f => ({ name: f.split('/').at(-1) }))); }
      if (q.method === 'POST') { if (refuse && path.endsWith(refuse)) return send(413, { statusCode: '413', error: 'Payload too large', message: 'too large' }); files.set(path, body); return send(200, { Id: '1', Key: path }); }
      if (q.method === 'DELETE') { for (const p of (JSON.parse(body.toString()) as { prefixes: string[] }).prefixes) files.delete(`photos/${p}`); return send(200, []); }
      const found = files.get(path); if (!found) return send(400, { statusCode: '404', error: 'not_found', message: 'Object not found' });
      r.writeHead(200, { 'content-type': 'image/webp' }); r.end(found);
    });
    await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok));
    store = supabasePhotos(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, 'secret-key');
  });
  afterAll(() => new Promise(ok => server.close(ok)));
  const photo = (n: string) => ({ name: `${n}.webp`, data: Buffer.from(n) });
  it('saves, reads and removes one photo without touching others', async () => {
    await store.put('item/one', [photo('480'), photo('960')]); await store.put('item/two', [photo('480')]);
    expect((await store.read('item/one', '960.webp'))?.toString()).toBe('960');
    await store.remove('item/one');
    expect(await store.read('item/one', '960.webp')).toBeNull();
    expect((await store.read('item/two', '480.webp'))?.toString()).toBe('480');
    expect([...keys]).toEqual(['secret-key']);
  });
  it('leaves no half-saved photo behind', async () => {
    refuse = '960.webp';
    await expect(store.put('item/half', [photo('480'), photo('960')])).rejects.toThrow(/upload/);
    refuse = '';
    expect(await store.read('item/half', '480.webp')).toBeNull();
  });
  it('tells a missing photo from a broken service, and refuses strange paths', async () => {
    down = true; await expect(store.read('item/two', '480.webp')).rejects.toThrow(/download/); down = false;
    await expect(store.read('../secrets', 'x.webp')).rejects.toThrow(/Unsafe/);
  });
});
