import { describe, expect, it } from 'vitest';
import { answerOffer, checkAmount, checkBundle, currentStatus, expiry, type Offer, OFFER_HOURS } from './offer';

const now = new Date('2026-12-27T12:00:00Z'), offer = (o: Partial<Offer> = {}): Offer => ({ status: 'open', by: 'buyer', amount: 4000, expiresAt: expiry(now), ...o });
describe('answering', () => {
  it.each([['accept', 'accepted'], ['decline', 'declined'], ['counter', 'countered']] as const)('the receiver can %s', (action, status) => {
    expect(answerOffer(offer(), 'seller', action, now)).toEqual({ status }); expect(answerOffer(offer({ by: 'seller' }), 'buyer', action, now)).toEqual({ status });
    expect(answerOffer(offer(), 'buyer', action, now)).toEqual({ problem: 'not_yours' });
  });
  it('only the maker can take it back', () => { expect(answerOffer(offer(), 'buyer', 'withdraw', now)).toEqual({ status: 'withdrawn' }); expect(answerOffer(offer(), 'seller', 'withdraw', now)).toEqual({ problem: 'not_yours' }); });
  it('expires at the exact moment, with no job needed', () => {
    const end = expiry(now); expect(end.getTime() - now.getTime()).toBe(OFFER_HOURS * 3600_000);
    expect(currentStatus(offer(), new Date(end.getTime() - 1))).toBe('open'); expect(currentStatus(offer(), end)).toBe('expired'); expect(answerOffer(offer(), 'seller', 'accept', end)).toEqual({ problem: 'expired' });
    expect(currentStatus(offer({ status: 'accepted' }), end)).toBe('accepted');
  });
  it.each(['accepted', 'declined', 'countered', 'withdrawn'] as const)('nothing changes a %s offer', status => expect(answerOffer(offer({ status }), 'seller', 'accept', now)).toEqual({ problem: 'closed' }));
});
it.each([[3000, null], [2500, null], [2499, 'too_low'], [4999, null], [5000, 'too_high'], [0, 'amount'], [-1, 'amount'], [3000.5, 'amount'], [NaN, 'amount']])('amount %s for an item of 5000: %s', (amount, problem) => expect(checkAmount(amount, { asking: 5000, minimum: 300 })).toBe(problem));
it('respects the minimum price and refuses the same amount twice', () => { expect(checkAmount(250, { asking: 400, minimum: 300 })).toBe('too_low'); expect(checkAmount(3000, { asking: 5000, minimum: 300, previous: 3000 })).toBe('same'); });
describe('bundles', () => {
  const a = { id: '1', sellerId: 's', price: 2000, available: true }, b = { ...a, id: '2', price: 1500 };
  it('adds up items of one seller', () => expect(checkBundle([a, b], 'x')).toEqual({ total: 3500, sellerId: 's' }));
  it.each([['too_few', [a], 'x'], ['too_few', [], 'x'], ['repeated', [a, a], 'x'], ['sellers', [a, { ...b, sellerId: 'z' }], 'x'], ['own', [a, b], 's'], ['unavailable', [a, { ...b, available: false }], 'x']] as const)('refuses: %s', (problem, items, buyer) => expect(checkBundle(items, buyer)).toEqual({ problem }));
});
