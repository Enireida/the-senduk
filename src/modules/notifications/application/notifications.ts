import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { asUser, type Database, type Tx } from '@/shared/db/client';
import { notifications } from '@/shared/db/schema';

export const notificationTypes = ['offer_received', 'offer_countered', 'offer_accepted', 'offer_declined', 'offer_expired', 'item_removed', 'item_restored', 'order_new', 'order_shipped', 'order_delivered', 'order_completed', 'order_expired', 'order_cancelled', 'order_refused', 'order_returned', 'order_lost', 'payout_paid'] as const;
export type NotificationType = (typeof notificationTypes)[number];
/** Written in the same transaction as the event, so one never exists without the other. The text is chosen when shown, in the reader's language. */
export const notify = (tx: Tx, userId: string, type: NotificationType, data: { title: string; conversationId?: string; orderId?: string; number?: string; amount?: string; username?: string }) => tx.insert(notifications).values({ userId, type, data: data as Record<string, string> });

export const listNotifications = (db: Database, userId: string) => asUser(db, userId, tx => tx.select().from(notifications).orderBy(desc(notifications.createdAt), desc(notifications.id)).limit(100));
export const readNotifications = (db: Database, userId: string) => asUser(db, userId, tx => tx.update(notifications).set({ readAt: new Date() }).where(isNull(notifications.readAt)));
export const countUnread = (db: Database, userId: string) => asUser(db, userId, async tx => (await tx.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, userId), isNull(notifications.readAt))))[0]!.n);
