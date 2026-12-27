import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { getMember, register } from '@/modules/identity/application/account';
import { sendPhoneCode, verifyPhoneCode } from '@/modules/identity/application/phone-verification';
import { consents, profiles, verifications } from '@/shared/db/schema';
import { makeUser, open } from './helpers';

const { db, close } = open(), secret = 'x'.repeat(32), sent: string[] = [];
const sms = { send: async (_: string, code: string) => { sent.push(code); } };
let n = 0;
const phone = () => `+35569${String(++n).padStart(7, '0')}`;
const send = (userId: string, p: string, ip = randomUUID()) => sendPhoneCode({ db, sms, secret }, { userId, phone: p, ip, message: c => c });
const verify = (userId: string, code: string) => verifyPhoneCode({ db, secret }, { userId, code });
const wrong = (code: string) => (code === '000000' ? '111111' : '000000');
afterAll(close);

describe('registration', () => {
  it('creates account, profile and consents, and refuses a taken username in any case', async () => {
    const a = { id: randomUUID(), email: 'a@example.test' }, b = { id: randomUUID(), email: 'b@example.test' };
    expect(await register(db, a, { username: 'testuese', city: 'Tiranë', locale: 'sq' })).toBe('ok');
    expect(await register(db, b, { username: 'testuese', city: 'Tiranë', locale: 'sq' })).toBe('username_taken');
    expect(await register(db, a, { username: 'tjeter', city: 'Tiranë', locale: 'sq' })).toBe('already_registered');
    expect(await db.select().from(consents).where(eq(consents.userId, a.id))).toHaveLength(2);
    expect(await getMember(db, b.id)).toBeNull();
    expect(await db.select().from(profiles).where(eq(profiles.userId, b.id))).toHaveLength(0);
  });
});
describe('phone verification', () => {
  it('verifies once with the right code', async () => {
    const u = await makeUser(db), p = phone(); await send(u, p); const code = sent.at(-1)!;
    expect(await verify(u, wrong(code))).toBe('wrong_code'); expect(await verify(u, code)).toBe('verified'); expect(await verify(u, code)).toBe('expired');
    expect((await getMember(db, u))!.phoneVerified).toBe(true);
    expect(await send(await makeUser(db), p)).toBe('phone_taken');
  });
  it('allows five guesses in total, even in parallel', async () => {
    const u = await makeUser(db); await send(u, phone()); const code = sent.at(-1)!;
    const r = await Promise.all(Array.from({ length: 12 }, () => verify(u, wrong(code))));
    expect(r.filter(x => x === 'wrong_code')).toHaveLength(5); expect(await verify(u, code)).toBe('expired');
  });
  it('refuses an old code', async () => {
    const u = await makeUser(db); await send(u, phone());
    await db.update(verifications).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(verifications.userId, u));
    expect(await verify(u, sent.at(-1)!)).toBe('expired');
  });
  it('limits messages per phone', async () => {
    const p = phone(), r: string[] = []; for (let i = 0; i < 4; i++) r.push(await send(await makeUser(db), p));
    expect(r).toEqual(['sent', 'sent', 'sent', 'too_many']);
  });
});
