import { eq } from 'drizzle-orm';
import type { Tx } from '@/shared/db/client';
import { users } from '@/shared/db/schema';
/** Staff functions check the role again in the database, whatever the page did. */
export async function requireStaff(tx: Tx, id: string) {
  const [u] = await tx.select({ role: users.role, suspendedAt: users.suspendedAt }).from(users).where(eq(users.id, id));
  if (!u || u.suspendedAt || (u.role !== 'support' && u.role !== 'admin')) throw new Error('Staff only');
}
