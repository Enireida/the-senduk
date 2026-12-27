/**
 * Bookkeeping for cash on delivery. Positive = debit, negative = credit, every list sums to zero.
 * The courier holds the cash, not us: `courier:<id>:owes` is what it must hand over.
 */
export type Entry = { account: string; owner?: string; amount: number };
export type Sale = { courier: string; sellerId: string; items: number; shipping: number; fee: number; commission: number };
const seller = (id: string, part: 'held' | 'due') => ({ account: `seller:${id}:${part}`, owner: id }), tidy = (list: Entry[]) => list.filter(e => e.amount !== 0);

/** Delivered: the courier took the full amount. The seller's share waits until the buyer's time to complain is over. */
export const delivered = (s: Sale): Entry[] => tidy([
  { account: `courier:${s.courier}:owes`, amount: s.items + s.shipping + s.fee }, { ...seller(s.sellerId, 'held'), amount: -(s.items - s.commission) },
  { account: `courier:${s.courier}:earned`, amount: -s.shipping }, { account: 'platform:income', amount: -(s.fee + s.commission) }]);
export const completed = (s: Sale): Entry[] => tidy([{ ...seller(s.sellerId, 'held'), amount: s.items - s.commission }, { ...seller(s.sellerId, 'due'), amount: -(s.items - s.commission) }]);
/** The courier paid the seller and us directly and kept its shipping price. */
export const settled = (s: Sale): Entry[] => tidy([
  { ...seller(s.sellerId, 'due'), amount: s.items - s.commission }, { account: 'platform:bank', amount: s.fee + s.commission }, { account: `courier:${s.courier}:earned`, amount: s.shipping },
  { account: `courier:${s.courier}:owes`, amount: -(s.items + s.shipping + s.fee) }]);
export type ShippingPayer = 'platform' | 'seller';
/** A trip nobody paid for at the door: the refused delivery, and the way back. */
export const unpaidTrip = (s: Pick<Sale, 'courier' | 'sellerId' | 'shipping'>, payer: ShippingPayer): Entry[] => tidy([
  payer === 'platform' ? { account: 'platform:shipping_cost', amount: s.shipping } : { ...seller(s.sellerId, 'due'), amount: s.shipping }, { account: `courier:${s.courier}:earned`, amount: -s.shipping }]);
/** Lost: a claim on the courier for the seller. It is a claim, not money. */
export const lost = (s: Sale): Entry[] => tidy([{ account: `courier:${s.courier}:claims`, amount: s.items - s.commission }, { ...seller(s.sellerId, 'held'), amount: -(s.items - s.commission) }]);
