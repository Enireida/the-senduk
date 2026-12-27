import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { blockMember, countUnreadConversations, getConversation, listConversations, markRead, sendMessage, startConversation, unblockMember } from '@/modules/messaging/application/conversations';
import { countUnread, listNotifications, readNotifications } from '@/modules/notifications/application/notifications';
import { getBundle, setBundled } from '@/modules/offers/application/bundles';
import { expireOffers, makeOffer, respondToOffer } from '@/modules/offers/application/offers';
import { asUser } from '@/shared/db/client';
import { blocks, bundles, conversations, listings, messages, notifications, offers, profiles, users } from '@/shared/db/schema';
import { codeOf, makeListing, makeUser, open } from './helpers';

const { db, close } = open(), HOUR = 3600_000;
let seller: string, buyer: string, stranger: string, item: string;
beforeAll(async () => { stranger = await makeUser(db); });
beforeEach(async () => { [seller, buyer] = [await makeUser(db), await makeUser(db)]; item = await makeListing(db, seller); }); // price 2000
afterAll(close);
const offered = async (amount = 1500, now?: Date) => { const r = await makeOffer(db, buyer, [item], amount, now); if ('problem' in r) throw new Error(r.problem); return r.conversationId; };
const latest = async (listingId = item) => (await db.select().from(offers).where(eq(offers.listingId, listingId))).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.status === 'open' ? -1 : 1))[0]!;
const types = async (id: string) => (await listNotifications(db, id)).map(n => n.type);
const say = async () => { const r = await startConversation(db, buyer, item, 'A është ende i lirë?'); if (typeof r === 'string') throw new Error(r); return r.id; };

describe('conversations', () => {
  it('has one per item and buyer, with unread counts for the other side only', async () => {
    const id = await say(); expect(await say()).toBe(id); expect(await sendMessage(db, seller, id, 'Po.')).toBe('sent');
    expect(await countUnreadConversations(db, seller)).toBe(1); expect((await listConversations(db, seller))[0]).toMatchObject({ id, unread: 2, last: { mine: true, body: 'Po.' } });
    await markRead(db, seller, id); expect(await countUnreadConversations(db, seller)).toBe(0); expect(await countUnreadConversations(db, buyer)).toBe(1);
    expect((await getConversation(db, buyer, id))!.messages.map(m => [m.mine, m.body])).toEqual([[true, 'A është ende i lirë?'], [true, 'A është ende i lirë?'], [false, 'Po.']]);
  });
  it('is closed to everyone else, in the app and in the database', async () => {
    const id = await say();
    expect(await getConversation(db, stranger, id)).toBeNull(); expect(await sendMessage(db, stranger, id, 'x')).toBe('not_found'); expect(await asUser(db, stranger, tx => tx.select().from(messages).where(eq(messages.conversationId, id)))).toEqual([]); expect(await asUser(db, null, tx => tx.select().from(conversations))).toEqual([]);
    expect(await codeOf(asUser(db, stranger, tx => tx.insert(messages).values({ conversationId: id, senderId: stranger, kind: 'text', body: 'x' })))).not.toBe('ok');
    expect(await codeOf(asUser(db, buyer, tx => tx.insert(messages).values({ conversationId: id, senderId: seller, kind: 'text', body: 'në emër të tjetrit' })))).toBe('42501');
    expect(await codeOf(asUser(db, buyer, tx => tx.insert(messages).values({ conversationId: id, senderId: buyer, kind: 'system', body: 'x' })))).toBe('42501');
    expect(await codeOf(asUser(db, buyer, tx => tx.update(messages).set({ body: 'ndryshuar' })))).toBe('42501');
    expect(await codeOf(asUser(db, stranger, tx => tx.insert(conversations).values({ listingId: item, buyerId: stranger, sellerId: buyer })))).toBe('42501');
  });
  it('cannot start on own, draft or unknown items', async () => { expect(await startConversation(db, seller, item, 'x')).toBe('not_found'); expect(await startConversation(db, buyer, await makeListing(db, seller, 'draft'), 'x')).toBe('not_found'); });
  it('flags contact details but delivers them', async () => { const id = await say(); await sendMessage(db, seller, id, 'Shkruaj në 069 123 4567'); expect((await getConversation(db, buyer, id))!.messages.at(-1)).toMatchObject({ flagged: true }); });
  it('survives an item that is no longer public', async () => { const id = await say(); await db.update(listings).set({ status: 'hidden' }).where(eq(listings.id, item)); expect((await getConversation(db, buyer, id))!.item).toBeNull(); expect(await sendMessage(db, buyer, id, 'Ende?')).toBe('sent'); });
});
describe('offers', () => {
  it('offer, counter, accept', async () => {
    const id = await offered(); expect(await types(seller)).toEqual(['offer_received']);
    expect(await respondToOffer(db, seller, (await latest()).id, 'counter', 1800)).toEqual({ conversationId: id }); expect(await types(buyer)).toEqual(['offer_countered']);
    expect(await respondToOffer(db, seller, (await latest()).id, 'accept', null)).toEqual({ problem: 'not_yours' });
    expect(await respondToOffer(db, buyer, (await latest()).id, 'accept', null)).toEqual({ conversationId: id }); expect(await types(seller)).toEqual(['offer_accepted', 'offer_received']);
    expect((await getConversation(db, buyer, id))!.messages.map(m => [m.offer!.amount, m.offer!.status])).toEqual([[1500, 'countered'], [1800, 'accepted']]);
    expect(await makeOffer(db, buyer, [item], 1600)).toEqual({ problem: 'already_accepted' });
  });
  it('decline and withdraw leave room for a new one', async () => { await offered(); await respondToOffer(db, seller, (await latest()).id, 'decline', null); await offered(1600); expect(await respondToOffer(db, buyer, (await latest()).id, 'withdraw', null)).toHaveProperty('conversationId'); await offered(1700); expect((await latest()).status).toBe('open'); });
  it('expires on time, tells the maker once, and makes room', async () => {
    const past = new Date(Date.now() - 49 * HOUR); await offered(1500, past); const o = await latest(); expect(o.status).toBe('open');
    expect(await respondToOffer(db, seller, o.id, 'accept', null)).toEqual({ problem: 'expired' });
    expect(await Promise.all([1, 2, 3].map(() => expireOffers(db, { userId: buyer })))).toContain(1); expect((await types(buyer)).filter(t => t === 'offer_expired')).toHaveLength(1); await offered(1600);
  });
  it('allows only one open offer, even when two arrive together', async () => { const r = await Promise.all([1500, 1600, 1700].map(a => makeOffer(db, buyer, [item], a))); expect(r.filter(x => 'conversationId' in x)).toHaveLength(1); expect(r.filter(x => 'problem' in x && x.problem === 'already_open')).toHaveLength(2); });
  it('accepts or withdraws, never both', async () => { await offered(); const { id } = await latest(); const r = await Promise.all([respondToOffer(db, seller, id, 'accept', null), respondToOffer(db, buyer, id, 'withdraw', null)]); expect(r.filter(x => 'conversationId' in x)).toHaveLength(1); });
  it.each([[900, 'too_low'], [2000, 'too_high'], [0, 'amount']])('refuses %s', async (amount, problem) => expect(await makeOffer(db, buyer, [item], amount)).toEqual({ problem }));
  it('refuses strangers, own items and items that are gone', async () => {
    await offered(); const { id } = await latest(); expect(await respondToOffer(db, stranger, id, 'accept', null)).toEqual({ problem: 'not_found' }); expect(await makeOffer(db, seller, [item], 1500)).toEqual({ problem: 'not_found' });
    await db.update(listings).set({ price: 1200 }).where(eq(listings.id, item)); expect(await respondToOffer(db, seller, id, 'accept', null)).toEqual({ problem: 'price_changed' });
    await db.update(listings).set({ status: 'hidden' }).where(eq(listings.id, item)); expect(await respondToOffer(db, seller, id, 'accept', null)).toEqual({ problem: 'unavailable' });
  });
  it('cannot be written or read around the rules', async () => {
    await offered(); const { id } = await latest();
    expect(await codeOf(asUser(db, seller, tx => tx.update(offers).set({ status: 'accepted' })))).toBe('42501'); expect(await asUser(db, stranger, tx => tx.select().from(offers).where(eq(offers.id, id)))).toEqual([]);
    await respondToOffer(db, seller, id, 'decline', null); expect(await codeOf(db.update(offers).set({ status: 'accepted' }).where(eq(offers.id, id)))).toBe('23001'); expect(await codeOf(db.update(offers).set({ amount: 1 }).where(eq(offers.id, id)))).toBe('23001');
  });
});
describe('blocking', () => {
  it.each(['seller', 'buyer'] as const)('by the %s stops messages and offers both ways', async who => {
    const id = await offered(), [by, other] = who === 'seller' ? [seller, buyer] : [buyer, seller]; await blockMember(db, by, other);
    expect((await latest()).status).toBe('declined'); expect(await sendMessage(db, buyer, id, 'x')).toBe('blocked'); expect(await sendMessage(db, seller, id, 'x')).toBe('blocked');
    const second = await makeListing(db, seller); expect(await startConversation(db, buyer, second, 'x')).toBe('blocked'); expect(await makeOffer(db, buyer, [second], 1500)).toEqual({ problem: 'blocked' }); expect(await setBundled(db, buyer, second, true)).toBe('not_found');
    // The database refuses too, whoever asks.
    expect(await codeOf(asUser(db, other, tx => tx.insert(messages).values({ conversationId: id, senderId: other, kind: 'text', body: 'x' })))).toBe('23001'); expect(await codeOf(db.insert(offers).values({ listingId: second, buyerId: buyer, amount: 1500, expiresAt: new Date() }))).toBe('23001');
    expect(await asUser(db, other, tx => tx.select().from(blocks))).toEqual([]); // the blocked person cannot look it up
    expect((await getConversation(db, other, id))).toMatchObject({ closed: true, blockedByMe: false }); await unblockMember(db, other, by); expect(await sendMessage(db, other, id, 'x')).toBe('blocked');
    await unblockMember(db, by, other); expect(await sendMessage(db, other, id, 'x')).toBe('sent');
  });
  it('suspended members cannot write', async () => { const id = await say(); await db.update(users).set({ suspendedAt: new Date() }).where(eq(users.id, buyer)); expect(await codeOf(sendMessage(db, buyer, id, 'x'))).toBe('23001'); });
});
describe('bundles', () => {
  it('collects items of one seller privately and turns into one offer', async () => {
    const second = await makeListing(db, seller), name = (await db.select().from(profiles).where(eq(profiles.userId, seller)))[0]!.username;
    for (const l of [item, second]) expect(await setBundled(db, buyer, l, true)).toBe('done'); expect((await getBundle(db, buyer, name))!.items).toHaveLength(2); expect(await asUser(db, seller, tx => tx.select().from(bundles))).toEqual([]);
    expect(await makeOffer(db, buyer, [item, second], 1900)).toEqual({ problem: 'too_low' }); // half of 4000
    const r = await makeOffer(db, buyer, [item, second], 3000); if ('problem' in r) throw new Error(r.problem);
    const [o] = (await getConversation(db, seller, r.conversationId))!.messages; expect(o!.offer).toMatchObject({ amount: 3000, items: ['Fustan', 'Fustan'] });
    const counter = await respondToOffer(db, seller, o!.offer!.id, 'counter', 3500); expect(counter).toHaveProperty('conversationId'); const last = (await getConversation(db, buyer, r.conversationId))!.messages.at(-1)!.offer!; expect(last.items).toHaveLength(2);
    await db.update(listings).set({ status: 'hidden' }).where(eq(listings.id, second)); expect(await respondToOffer(db, buyer, last.id, 'accept', null)).toEqual({ problem: 'unavailable' }); expect((await getBundle(db, buyer, name))!.items).toHaveLength(1);
    await setBundled(db, buyer, item, false); expect((await getBundle(db, buyer, name))!.items).toHaveLength(0);
  });
  it('never mixes sellers', async () => { const foreign = await makeListing(db, stranger); expect(await makeOffer(db, buyer, [item, foreign], 3000)).toEqual({ problem: 'not_found' }); });
});
it('notifications belong to one person', async () => {
  await offered(); expect(await countUnread(db, seller)).toBe(1); expect(await asUser(db, buyer, tx => tx.select().from(notifications).where(eq(notifications.userId, seller)))).toEqual([]);
  await readNotifications(db, buyer); expect(await countUnread(db, seller)).toBe(1); await readNotifications(db, seller); expect(await countUnread(db, seller)).toBe(0);
  expect(await codeOf(asUser(db, seller, tx => tx.update(notifications).set({ type: 'x' }).where(and(eq(notifications.userId, seller)))))).toBe('42501');
});
