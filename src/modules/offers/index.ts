import 'server-only';
import { cache } from 'react';
import { countUnreadConversations } from '@/modules/messaging/application/conversations';
import { countUnread } from '@/modules/notifications/application/notifications';
import { systemDb } from '@/shared/db/server';
import { expireOffers, hasExpired } from './application/offers';

/** Once per request: closes offers whose time is over, then counts what is new. Stands in for a scheduler until there is one. */
export const dealNews = cache(async (userId: string) => {
  const db = systemDb();
  if (await hasExpired(db, userId)) await expireOffers(db, { userId });
  const [conversations, notifications] = await Promise.all([countUnreadConversations(db, userId), countUnread(db, userId)]);
  return { conversations, notifications, any: conversations + notifications > 0 };
});
