import 'server-only';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { env } from '@/shared/config/env';
import { systemDb } from '@/shared/db/server';
import type { AuthProvider } from '../application/ports';

// MOCK. Local and test only: env.ts refuses it anywhere else. Its tables are not part of the migrations.
const COOKIE = 'mock_session', DAY = 86400;
const hash = (p: string, salt: string) => scryptSync(p, salt, 32);
const sha = (t: string) => createHash('sha256').update(t).digest('hex');
// The statements run as one transaction, so the lock is held until the tables are visible to others.
let ready: Promise<unknown> | undefined;
const db = async () => {
  await (ready ??= systemDb().execute(sql.raw(`select pg_advisory_xact_lock(7201); create schema if not exists mock_auth;
    create table if not exists mock_auth.users(id uuid primary key, email text unique not null, salt text not null, pass text not null);
    create table if not exists mock_auth.sessions(token text primary key, user_id uuid not null, expires_at timestamptz not null);`)).catch(e => { ready = undefined; throw e; }));
  return systemDb();
};
async function start(userId: string) {
  const token = randomBytes(32).toString('hex');
  await (await db()).execute(sql`insert into mock_auth.sessions values (${sha(token)}, ${userId}, now() + interval '7 days')`);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * DAY, secure: env().APP_URL.startsWith('https') });
}
export const mockAuth: AuthProvider = {
  async getIdentity() {
    const token = (await cookies()).get(COOKIE)?.value;
    if (!token) return null;
    const [u] = await (await db()).execute<{ id: string; email: string }>(sql`select u.id, u.email from mock_auth.sessions s join mock_auth.users u on u.id = s.user_id where s.token = ${sha(token)} and s.expires_at > now()`);
    return u ? { id: u.id, email: u.email } : null;
  },
  async signUp(email, password) {
    const id = randomUUID(), salt = randomBytes(16).toString('hex');
    const made = await (await db()).execute(sql`insert into mock_auth.users values (${id}, ${email.toLowerCase()}, ${salt}, ${hash(password, salt).toString('hex')}) on conflict (email) do nothing returning id`);
    if (!made.length) return { ok: false, error: 'email_taken' };
    await start(id);
    return { ok: true, next: 'signed_in' };
  },
  async signIn(email, password) {
    const [u] = await (await db()).execute<{ id: string; salt: string; pass: string }>(sql`select id, salt, pass from mock_auth.users where email = ${email.toLowerCase()}`);
    if (!u || !timingSafeEqual(hash(password, u.salt), Buffer.from(u.pass, 'hex'))) return { ok: false, error: 'invalid_credentials' };
    await start(u.id);
    return { ok: true };
  },
  async signOut() {
    const store = await cookies(), token = store.get(COOKIE)?.value;
    if (token) await (await db()).execute(sql`delete from mock_auth.sessions where token = ${sha(token)}`);
    store.delete(COOKIE);
  },
  async googleSignInUrl() { return null; }
};
