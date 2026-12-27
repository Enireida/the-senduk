import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { asUser, type Database, type Tx } from '@/shared/db/client';
import { auditLog, listingPhotos, listings, moderationActions, profiles, reports, users } from '@/shared/db/schema';
import { notify } from '@/modules/notifications/application/notifications';
import type { Reason } from '../domain/reasons';

export const reportListing = (db: Database, reporterId: string, listingId: string, reason: Reason, details: string): Promise<'reported' | 'not_found'> => asUser(db, reporterId, async tx => {
  const [l] = await tx.select({ sellerId: listings.sellerId }).from(listings).where(and(eq(listings.id, listingId), inArray(listings.status, ['active', 'reserved', 'sold'])));
  if (!l || l.sellerId === reporterId) return 'not_found';
  await tx.insert(reports).values({ reporterId, listingId, reason, details }).onConflictDoNothing(); // one open report per person and item
  return 'reported';
});
/** Why the item was taken down. Readable only by its seller. */
export const removalReason = (db: Database, sellerId: string, listingId: string) => asUser(db, sellerId, async tx => {
  const [a] = await tx.select({ reason: moderationActions.reason }).from(moderationActions).where(and(eq(moderationActions.listingId, listingId), eq(moderationActions.action, 'remove'))).orderBy(desc(moderationActions.createdAt)).limit(1);
  return (a?.reason ?? 'other') as Reason;
});

// Staff functions check the role again in the database, whatever the page did.
async function requireStaff(tx: Tx, id: string) {
  const [u] = await tx.select({ role: users.role, suspendedAt: users.suspendedAt }).from(users).where(eq(users.id, id));
  if (!u || u.suspendedAt || (u.role !== 'support' && u.role !== 'admin')) throw new Error('Staff only');
}
const item = { id: listings.id, title: listings.title, description: listings.description, status: listings.status, seller: profiles.username, photo: listingPhotos.path };
const items = (tx: Tx) => tx.select(item).from(listings).innerJoin(profiles, eq(profiles.userId, listings.sellerId)).leftJoin(listingPhotos, and(eq(listingPhotos.listingId, listings.id), eq(listingPhotos.position, 0))).$dynamic();

export const moderationQueue = (db: Database, staffId: string) => db.transaction(async tx => {
  await requireStaff(tx, staffId);
  const open = await tx.select({ listingId: reports.listingId, reason: reports.reason, details: reports.details }).from(reports).where(isNull(reports.handledAt)).orderBy(asc(reports.createdAt)).limit(200);
  const ids = [...new Set(open.flatMap(r => r.listingId ?? []))], found = ids.length ? await items(tx).where(inArray(listings.id, ids)) : [];
  return {
    reported: ids.flatMap(id => { const l = found.find(x => x.id === id); return l ? [{ ...l, reports: open.filter(r => r.listingId === id).map(r => ({ reason: r.reason as Reason, details: r.details })) }] : []; }),
    removed: await items(tx).where(eq(listings.status, 'removed')).orderBy(desc(listings.updatedAt)).limit(30)
  };
});
export type Decision = { kind: 'remove'; reason: Reason } | { kind: 'dismiss' } | { kind: 'restore' };
/** Every decision closes the open reports and leaves a moderation record and an audit entry, all or nothing. */
export const decide = (db: Database, staffId: string, listingId: string, decision: Decision): Promise<'done' | 'not_found' | 'busy'> => db.transaction(async tx => {
  await requireStaff(tx, staffId);
  const [l] = await tx.select().from(listings).where(eq(listings.id, listingId)).for('update');
  if (!l || l.sellerId === staffId || (decision.kind === 'restore' && l.status !== 'removed')) return 'not_found';
  if (decision.kind === 'remove') {
    if (l.status === 'reserved' || l.status === 'sold') return 'busy'; // an order exists: that is a dispute, not a takedown
    if (l.status === 'removed') return 'done';
    await tx.update(listings).set({ status: 'removed' }).where(eq(listings.id, listingId));
  }
  if (decision.kind === 'restore') await tx.update(listings).set({ status: 'hidden' }).where(eq(listings.id, listingId));
  const reason = decision.kind === 'remove' ? decision.reason : 'none';
  await tx.update(reports).set({ handledAt: new Date() }).where(and(eq(reports.listingId, listingId), isNull(reports.handledAt)));
  await tx.insert(moderationActions).values({ actorId: staffId, listingId, action: decision.kind, reason });
  await tx.insert(auditLog).values({ actorId: staffId, action: `listing.${decision.kind}`, targetType: 'listing', targetId: listingId, details: { reason, from: l.status } });
  if (decision.kind !== 'dismiss') await notify(tx, l.sellerId, decision.kind === 'remove' ? 'item_removed' : 'item_restored', { title: l.title });
  return 'done';
});
