export type Money = { amount: number; currency: 'ALL' };

export function lek(amount: number): Money {
  if (!Number.isSafeInteger(amount)) throw new RangeError('Money must be a whole number');
  return { amount, currency: 'ALL' };
}
/** Same output on server and browser, whatever locale data they ship. */
export const formatMoney = ({ amount }: Money, locale: 'sq' | 'en') =>
  `${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}\u00a0${locale === 'sq' ? 'lekë' : 'ALL'}`;

export type FeeRules = { fixed: number; bps: number };
/** Fixed part once per order, plus a share of the item total, rounded half up. */
export function buyerFee(itemsTotal: number, { fixed, bps }: FeeRules): number {
  lek(itemsTotal); lek(fixed); lek(bps);
  if (itemsTotal <= 0 || fixed < 0 || bps < 0) throw new RangeError('Invalid fee input');
  return fixed + Math.floor((itemsTotal * bps + 5000) / 10000);
}
