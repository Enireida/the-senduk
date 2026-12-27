import { and, asc, count, desc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { hasContact } from '@/modules/catalog/domain/listing';
import { currentStatus, type OfferStatus } from '@/modules/offers/domain/offer';
import { asUser, type Database, type Tx } from '@/shared/db/client';
import { blocks, conversations, listingPhotos, listings, messages, notifications, offerItems, offers, profiles } from '@/shared/db/schema';

export const MAX_MESSAGE = 1000;
export const cleanMessage = (text: unknown) => (typeof text === 'string' ? text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_MESSAGE).trim() : '');

export async function areBlocked(tx: Tx | Database, a: string, b: string): Promise<boolean> { const [r] = await tx.execute<{ blocked: boolean }>(sql`select are_blocked(${a}, ${b}) as blocked`); return r!.blocked; }
/** One conversation per item and buyer, however many times it is opened. */
export async function ensureConversation(tx: Tx, c: { listingId: string; buyerId: string; sellerId: string }): Promise<string> {
  const mine = and(eq(conversations.listingId, c.listingId), eq(conversations.buyerId, c.buyerId)), find = async () => (await tx.select({ id: conversations.id }).from(conversations).where(mine))[0]?.id;
  const old = await find();
  if (old) return old;
  await tx.insert(conversations).values(c).onConflictDoNothing();
  return (await find())!;
}
const write = (tx: Tx, conversationId: string, senderId: string, body: string) => tx.insert(messages).values({ conversationId, senderId, kind: 'text', body, flagged: hasContact(body) });

export const startConversation = (db: Database, userId: string, listingId: string, body: string): Promise<{ id: string } | 'not_found' | 'blocked'> => asUser(db, userId, async tx => {
  const [l] = await tx.select({ sellerId: listings.sellerId }).from(listings).where(and(eq(listings.id, listingId), inArray(listings.status, ['active', 'reserved'])));
  if (!l || l.sellerId === userId) return 'not_found';
  if (await areBlocked(tx, userId, l.sellerId)) return 'blocked';
  const id = await ensureConversation(tx, { listingId, buyerId: userId, sellerId: l.sellerId });
  await write(tx, id, userId, body);
  return { id };
});
export const sendMessage = (db: Database, userId: string, conversationId: string, body: string): Promise<'sent' | 'not_found' | 'blocked'> => asUser(db, userId, async tx => {
  const [c] = await tx.select().from(conversations).where(eq(conversations.id, conversationId));
  if (!c) return 'not_found';
  if (await areBlocked(tx, c.buyerId, c.sellerId)) return 'blocked';
  await write(tx, conversationId, userId, body);
  return 'sent';
});
/** Also clears the notices about this conversation: the person has seen what they announced. */
export const markRead = (db: Database, userId: string, conversationId: string) => asUser(db, userId, async tx => {
  await tx.update(messages).set({ readAt: new Date() }).where(and(eq(messages.conversationId, conversationId), ne(messages.senderId, userId), isNull(messages.readAt)));
  await tx.update(notifications).set({ readAt: new Date() }).where(and(isNull(notifications.readAt), sql`${notifications.data}->>'conversationId' = ${conversationId}`));
});
/** Conversations with something new, not the number of messages. */
export const countUnreadConversations = (db: Database, userId: string) => asUser(db, userId, async tx => (await tx.select({ n: sql<number>`count(distinct ${messages.conversationId})::int` }).from(messages).where(and(ne(messages.senderId, userId), isNull(messages.readAt))))[0]!.n);

const strip = { title: listings.title, price: listings.price, status: listings.status, path: listingPhotos.path, width: listingPhotos.width, height: listingPhotos.height };
/** A join over two tables gives an object full of nulls when nothing matched. */
type Strip = { title: string; price: number | null; status: string; path: string | null; width: number | null; height: number | null };
const shown = (item: { [K in keyof Strip]: Strip[K] | null } | null): Strip | null => (item && item.title !== null && item.status !== null ? { ...item, title: item.title, status: item.status } : null);
const base = (tx: Tx, userId: string) => tx.select({ c: conversations, username: profiles.username, item: strip }).from(conversations)
  .innerJoin(profiles, eq(profiles.userId, sql`case when ${conversations.buyerId} = ${userId} then ${conversations.sellerId} else ${conversations.buyerId} end`))
  .leftJoin(listings, eq(listings.id, conversations.listingId)) // hidden and removed items disappear for the buyer, the conversation stays
  .leftJoin(listingPhotos, and(eq(listingPhotos.listingId, listings.id), eq(listingPhotos.position, 0))).$dynamic();

export const listConversations = (db: Database, userId: string) => asUser(db, userId, async tx => {
  const rows = await base(tx, userId).where(sql`${conversations.lastMessageAt} is not null`).orderBy(desc(conversations.lastMessageAt)).limit(100), ids = rows.map(r => r.c.id);
  if (!ids.length) return [];
  const last = await tx.selectDistinctOn([messages.conversationId], { id: messages.conversationId, senderId: messages.senderId, kind: messages.kind, body: messages.body }).from(messages).where(inArray(messages.conversationId, ids)).orderBy(messages.conversationId, desc(messages.createdAt), desc(messages.id));
  const unread = await tx.select({ id: messages.conversationId, n: count() }).from(messages).where(and(inArray(messages.conversationId, ids), ne(messages.senderId, userId), isNull(messages.readAt))).groupBy(messages.conversationId);
  return rows.map(({ c, username, item }) => { const m = last.find(x => x.id === c.id); return { id: c.id, username, item: shown(item), at: c.lastMessageAt!, last: m && { mine: m.senderId === userId, kind: m.kind, body: m.body }, unread: unread.find(x => x.id === c.id)?.n ?? 0 }; });
});

export type OfferView = { id: string; amount: number; mine: boolean; status: OfferStatus; expiresAt: Date; items: string[]; asking: number | null; holds: boolean };
export const getConversation = (db: Database, userId: string, id: string, now = new Date()) => asUser(db, userId, async tx => {
  const [row] = await base(tx, userId).where(eq(conversations.id, id));
  if (!row) return null;
  const { c } = row, buying = c.buyerId === userId, otherId = buying ? c.sellerId : c.buyerId;
  const recent = (await tx.select().from(messages).where(eq(messages.conversationId, id)).orderBy(desc(messages.createdAt), desc(messages.id)).limit(200)).reverse();
  const made = await tx.select().from(offers).where(and(eq(offers.listingId, c.listingId), eq(offers.buyerId, c.buyerId)));
  const parts = made.length ? await tx.select({ offerId: offerItems.offerId, title: listings.title, price: listings.price, status: listings.status }).from(offerItems).leftJoin(listings, eq(listings.id, offerItems.listingId)).where(inArray(offerItems.offerId, made.map(o => o.id))).orderBy(asc(offerItems.listingId)) : [];
  const total = (rows: { price: number | null; status: string | null }[]) => (rows.every(r => r.status === 'active' && r.price !== null) ? rows.reduce((sum, r) => sum + r.price!, 0) : null);
  const view = new Map(made.map((o): [string, OfferView] => [o.id, { id: o.id, amount: o.amount, mine: o.byBuyer === buying, status: currentStatus({ status: o.status, by: o.byBuyer ? 'buyer' : 'seller', amount: o.amount, expiresAt: o.expiresAt }, now), expiresAt: o.expiresAt, holds: o.status === 'accepted' && o.expiresAt > now, items: parts.filter(p => p.offerId === o.id).map(p => p.title ?? ''), asking: total(parts.some(p => p.offerId === o.id) ? parts.filter(p => p.offerId === o.id) : [{ price: row.item?.price ?? null, status: row.item?.status ?? null }]) }]));
  const [own] = await tx.select({ id: blocks.blockedId }).from(blocks).where(eq(blocks.blockedId, otherId));
  return {
    id, buying, listingId: c.listingId, other: { id: otherId, username: row.username }, item: shown(row.item),
    messages: recent.map(m => ({ id: m.id, mine: m.senderId === userId, body: m.body, at: m.createdAt, flagged: m.flagged, unread: !m.readAt && m.senderId !== userId, offer: m.offerId ? (view.get(m.offerId) ?? null) : null })),
    blockedByMe: !!own, closed: await areBlocked(tx, c.buyerId, c.sellerId)
  };
});
export type ConversationView = NonNullable<Awaited<ReturnType<typeof getConversation>>>;

/** What a visitor already has going with this seller, for the item page. */
export const dealState = (db: Database, userId: string, listingId: string, sellerId: string) => asUser(db, userId, async tx => {
  const [c] = await tx.select({ id: conversations.id }).from(conversations).where(and(eq(conversations.listingId, listingId), eq(conversations.buyerId, userId)));
  return { conversationId: c?.id ?? null, closed: await areBlocked(tx, userId, sellerId) };
});
/** Blocking works in both directions and takes back every open offer between the two people. */
export const blockMember = (db: Database, userId: string, otherId: string) => db.transaction(async tx => {
  if (userId === otherId) return;
  await tx.insert(blocks).values({ blockerId: userId, blockedId: otherId }).onConflictDoNothing();
  const between = (buyer: string, seller: string) => and(eq(offers.buyerId, buyer), inArray(offers.listingId, tx.select({ id: listings.id }).from(listings).where(eq(listings.sellerId, seller))));
  await tx.update(offers).set({ status: 'declined' }).where(and(eq(offers.status, 'open'), or(between(userId, otherId), between(otherId, userId))));
});
export const unblockMember = (db: Database, userId: string, otherId: string) => asUser(db, userId, tx => tx.delete(blocks).where(and(eq(blocks.blockerId, userId), eq(blocks.blockedId, otherId))));
export const hasBlocked = (db: Database, userId: string, otherId: string) => asUser(db, userId, async tx => (await tx.select({ id: blocks.blockedId }).from(blocks).where(eq(blocks.blockedId, otherId))).length > 0);
