import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import type { Database } from '@/shared/db/client';
import { users, verifications } from '@/shared/db/schema';
import { allow } from '@/shared/rate-limit';
import type { SmsSender } from './ports';

const MINUTES = 5, MAX_ATTEMPTS = 5, HOUR = 3600, DAY = 86400;
/** Stops a cost attack even if every other limit is bypassed. Raise it as real sign-ups grow. */
const DAILY_SMS_CAP = 300;
export type SendResult = 'sent' | 'too_many' | 'phone_taken';
export type VerifyResult = 'verified' | 'wrong_code' | 'expired' | 'phone_taken';
const digest = (secret: string, userId: string, phone: string, code: string) => createHmac('sha256', secret).update(`${userId}:${phone}:${code}`).digest('hex');

const taken = async (db: Database, phone: string, userId: string) => {
  const [row] = await db.select({ id: users.id }).from(users).where(and(eq(users.phone, phone), sql`${users.phoneVerifiedAt} is not null`));
  return !!row && row.id !== userId;
};

export async function sendPhoneCode(deps: { db: Database; sms: SmsSender; secret: string }, input: { userId: string; phone: string; ip: string; message: (code: string) => string }): Promise<SendResult> {
  const { db } = deps, { userId, phone, ip } = input;
  for (const [key, limit, window] of [[`otp:user:${userId}`, 5, DAY], [`otp:phone:${phone}`, 3, HOUR], [`otp:ip:${ip}`, 10, HOUR], ['otp:all', DAILY_SMS_CAP, DAY]] as const)
    if (!(await allow(db, key, limit, window))) return 'too_many';
  if (await taken(db, phone, userId)) return 'phone_taken';
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await db.insert(verifications).values({ userId, kind: 'phone', target: phone, codeHash: digest(deps.secret, userId, phone, code), expiresAt: new Date(Date.now() + MINUTES * 60_000) });
  await deps.sms.send(phone, input.message(code));
  return 'sent';
}

export async function verifyPhoneCode(deps: { db: Database; secret: string }, { userId, code }: { userId: string; code: string }): Promise<VerifyResult> {
  const { db } = deps;
  const [latest] = await db.select().from(verifications).where(and(eq(verifications.userId, userId), eq(verifications.kind, 'phone'))).orderBy(desc(verifications.createdAt)).limit(1);
  if (!latest) return 'expired';
  // Counting first, in one statement, means parallel guesses cannot exceed the limit.
  const [row] = await db.update(verifications).set({ attempts: sql`${verifications.attempts} + 1` })
    .where(and(eq(verifications.id, latest.id), isNull(verifications.usedAt), gt(verifications.expiresAt, new Date()), lt(verifications.attempts, MAX_ATTEMPTS))).returning();
  if (!row) return 'expired';
  if (!timingSafeEqual(Buffer.from(digest(deps.secret, userId, row.target, code)), Buffer.from(row.codeHash))) return 'wrong_code';
  if (await taken(db, row.target, userId)) return 'phone_taken';
  await db.transaction(async tx => {
    await tx.update(verifications).set({ usedAt: new Date() }).where(eq(verifications.id, row.id));
    await tx.update(users).set({ phone: row.target, phoneVerifiedAt: new Date() }).where(eq(users.id, userId));
  });
  return 'verified';
}
