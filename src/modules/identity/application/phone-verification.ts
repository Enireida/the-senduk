import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '@/shared/db/client';
import { users, verifications } from '@/shared/db/schema';
import { checkCode, sendCode } from './codes';
import type { SmsSender } from './ports';

export type SendResult = 'sent' | 'too_many' | 'phone_taken';
export type VerifyResult = 'verified' | 'wrong_code' | 'expired' | 'phone_taken';
const taken = async (db: Database, phone: string, userId: string) => {
  const [row] = await db.select({ id: users.id }).from(users).where(and(eq(users.phone, phone), sql`${users.phoneVerifiedAt} is not null`));
  return !!row && row.id !== userId;
};
export async function sendPhoneCode(deps: { db: Database; sms: SmsSender; secret: string }, input: { userId: string; phone: string; ip: string; message: (code: string) => string }): Promise<SendResult> {
  const r = await sendCode(deps, { ...input, kind: 'phone', target: input.phone, refuse: () => taken(deps.db, input.phone, input.userId) });
  return r === 'refused' ? 'phone_taken' : r;
}
export async function verifyPhoneCode(deps: { db: Database; secret: string }, { userId, code }: { userId: string; code: string }): Promise<VerifyResult> {
  const { db } = deps, r = await checkCode(deps, { kind: 'phone', userId, code });
  if (typeof r === 'string') return r;
  if (await taken(db, r.target, userId)) return 'phone_taken';
  await db.transaction(async tx => {
    await tx.update(verifications).set({ usedAt: new Date() }).where(eq(verifications.id, r.id));
    await tx.update(users).set({ phone: r.target, phoneVerifiedAt: new Date() }).where(eq(users.id, userId));
  });
  return 'verified';
}
