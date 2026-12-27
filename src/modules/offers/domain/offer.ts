/** Pure rules for offers and bundles. Nothing here knows the database or the clock. */
export type Side = 'buyer' | 'seller';
export type OfferStatus = 'open' | 'accepted' | 'declined' | 'countered' | 'withdrawn' | 'expired';
export type Offer = { status: OfferStatus; by: Side; amount: number; expiresAt: Date };
export type OfferAction = 'accept' | 'decline' | 'counter' | 'withdraw';
export type OfferProblem = 'closed' | 'expired' | 'not_yours' | 'amount' | 'too_low' | 'too_high' | 'same';

/** Our own first values, not confirmed by the founder. */
export const OFFER_HOURS = 48, LOWEST_SHARE = 0.5, MAX_BUNDLE = 10;

const results = { accept: 'accepted', decline: 'declined', counter: 'countered', withdraw: 'withdrawn' } as const;
/** An offer past its time is expired even before any job has written that down. */
export const currentStatus = (o: Offer, now: Date): OfferStatus => (o.status === 'open' && o.expiresAt <= now ? 'expired' : o.status);
export const expiry = (now: Date) => new Date(now.getTime() + OFFER_HOURS * 3600_000);

/** Whoever received the offer answers it; whoever made it can only take it back. */
export function answerOffer(o: Offer, who: Side, action: OfferAction, now: Date): { status: OfferStatus } | { problem: OfferProblem } {
  const status = currentStatus(o, now);
  if (status === 'expired') return { problem: 'expired' };
  if (status !== 'open') return { problem: 'closed' };
  if ((action === 'withdraw') !== (o.by === who)) return { problem: 'not_yours' };
  return { status: results[action] };
}
/** The lowest amount an offer may have. When it is not below the asking price, there is nothing to offer. */
export const lowestOffer = (asking: number, minimum: number) => Math.max(minimum, Math.ceil(asking * LOWEST_SHARE));
/** `minimum` is the lowest item price from settings. `previous` is the amount being countered. */
export function checkAmount(amount: number, { asking, minimum, previous }: { asking: number; minimum: number; previous?: number }): OfferProblem | null {
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'amount';
  if (amount < lowestOffer(asking, minimum)) return 'too_low';
  if (amount >= asking) return 'too_high';
  return amount === previous ? 'same' : null;
}

export type BundleItem = { id: string; sellerId: string; price: number; available: boolean };
export type BundleProblem = 'too_few' | 'repeated' | 'sellers' | 'unavailable' | 'own';
/** Several items of one seller, bought together. The total is the asking price an offer is compared with. */
export function checkBundle(items: readonly BundleItem[], buyerId: string): { total: number; sellerId: string } | { problem: BundleProblem } {
  const [first] = items;
  if (!first || items.length < 2) return { problem: 'too_few' };
  if (new Set(items.map(i => i.id)).size !== items.length) return { problem: 'repeated' };
  if (items.some(i => i.sellerId !== first.sellerId)) return { problem: 'sellers' };
  if (first.sellerId === buyerId) return { problem: 'own' };
  if (items.some(i => !i.available)) return { problem: 'unavailable' };
  return { total: items.reduce((sum, i) => sum + i.price, 0), sellerId: first.sellerId };
}
