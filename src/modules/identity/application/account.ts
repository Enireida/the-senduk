import { eq } from 'drizzle-orm';
import { asUser, type Database } from '@/shared/db/client';
import { consents, profiles, users } from '@/shared/db/schema';
import type { Identity } from './ports';

export const TERMS_VERSION = 'draft-1';
export type Member = { id: string; email: string; username: string; city: string; bio: string; phone: string | null; phoneVerified: boolean; suspended: boolean; role: (typeof users.$inferSelect)['role'] };

export async function getMember(db: Database, id: string): Promise<Member | null> {
  const [row] = await asUser(db, id, tx => tx.select({ u: users, p: profiles }).from(users).innerJoin(profiles, eq(profiles.userId, users.id)).where(eq(users.id, id)));
  if (!row || row.u.deletedAt) return null;
  const { u, p } = row;
  return { id: u.id, email: u.email, username: p.username, city: p.city, bio: p.bio, phone: u.phone, phoneVerified: !!u.phoneVerifiedAt, suspended: !!u.suspendedAt, role: u.role };
}

const violates = (e: unknown, name: string) => {
  const c = (e as { cause?: { constraint_name?: string } }).cause ?? (e as { constraint_name?: string });
  return c.constraint_name === name;
};
/** First visit after signing up: creates account, public profile and consent record together. */
export async function register(db: Database, who: Identity, input: { username: string; city: string; locale: 'sq' | 'en' }): Promise<'ok' | 'username_taken' | 'already_registered'> {
  try {
    await db.transaction(async tx => {
      await tx.insert(users).values({ id: who.id, email: who.email });
      await tx.insert(profiles).values({ userId: who.id, ...input });
      await tx.insert(consents).values(['terms', 'privacy'].map(document => ({ userId: who.id, document, version: TERMS_VERSION, granted: true })));
    });
    return 'ok';
  } catch (e) {
    if (violates(e, 'profiles_username_key')) return 'username_taken';
    if (violates(e, 'users_pkey')) return 'already_registered';
    throw e;
  }
}
export const updateProfile = (db: Database, id: string, input: { city: string; bio: string }) =>
  asUser(db, id, tx => tx.update(profiles).set(input).where(eq(profiles.userId, id)));
export const getProfileName = (db: Database, id: string) => asUser(db, null, async tx => (await tx.select({ username: profiles.username }).from(profiles).where(eq(profiles.userId, id)))[0]?.username ?? '');
