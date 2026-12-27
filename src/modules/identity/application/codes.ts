import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import type { Database } from '@/shared/db/client';
import { verifications } from '@/shared/db/schema';
import { allow } from '@/shared/rate-limit';
import type { SmsSender } from './ports';

const MINUTES = 5, MAX_ATTEMPTS = 5, HOUR = 3600, DAY = 86400;
/** Stops a cost attack even if every other limit is bypassed. Raise it as real sign-ups grow. */
const DAILY_SMS_CAP = 300;
type Kind = 'phone' | 'order';
/** Texts allowed per member and day, and per phone number and hour. */
const limits: Record<Kind, [number, number]> = { phone: [5, 3], order: [15, 6] };
const digest = (secret: string, userId: string, target: string, code: string) => createHmac('sha256', secret).update(`${userId}:${target}:${code}`).digest('hex');

/** `target` is what the code proves: a phone number, or an order. */
export async function sendCode({ db, sms, secret }: { db: Database; sms: SmsSender; secret: string }, i: { kind: Kind; userId: string; target: string; phone: string; ip: string; message: (code: string) => string; refuse?: () => Promise<boolean> }): Promise<'sent' | 'too_many' | 'refused'> {
  const [perUser, perPhone] = limits[i.kind], own = i.kind === 'phone' ? '' : `${i.kind}:`;
  for (const [key, limit, window] of [[`otp:${own}user:${i.userId}`, perUser, DAY], [`otp:${own}phone:${i.phone}`, perPhone, HOUR], [`otp:ip:${i.ip}`, 10, HOUR], ['otp:all', DAILY_SMS_CAP, DAY]] as const)
    if (!(await allow(db, key, limit, window))) return 'too_many';
  if (await i.refuse?.()) return 'refused';
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await db.insert(verifications).values({ userId: i.userId, kind: i.kind, target: i.target, codeHash: digest(secret, i.userId, i.target, code), expiresAt: new Date(Date.now() + MINUTES * 60_000) });
  await sms.send(i.phone, i.message(code));
  return 'sent';
}
/** Checks the newest code. `target` narrows it to one order; for phones the code itself says which number it proves. */
export async function checkCode({ db, secret }: { db: Database; secret: string }, i: { kind: Kind; userId: string; target?: string; code: string }): Promise<{ id: string; target: string } | 'wrong_code' | 'expired'> {
  const [latest] = await db.select().from(verifications).where(and(eq(verifications.userId, i.userId), eq(verifications.kind, i.kind), i.target ? eq(verifications.target, i.target) : undefined)).orderBy(desc(verifications.createdAt)).limit(1);
  if (!latest) return 'expired';
  // Counting first, in one statement, means parallel guesses cannot exceed the limit.
  const [row] = await db.update(verifications).set({ attempts: sql`${verifications.attempts} + 1` })
    .where(and(eq(verifications.id, latest.id), isNull(verifications.usedAt), gt(verifications.expiresAt, new Date()), lt(verifications.attempts, MAX_ATTEMPTS))).returning();
  if (!row) return 'expired';
  return timingSafeEqual(Buffer.from(digest(secret, i.userId, row.target, i.code)), Buffer.from(row.codeHash)) ? { id: row.id, target: row.target } : 'wrong_code';
}
